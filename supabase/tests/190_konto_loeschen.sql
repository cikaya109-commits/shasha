-- TEST: Konto löschen: sofort unsichtbar, Chats weg, behalten möglich, nur der Dienst löscht endgültig
do $$
declare w   uuid := tests.complete_user('41791005001', 'female');
        m   uuid := tests.complete_user('41791005002', 'male', date '1993-03-03');
        m2  uuid := tests.complete_user('41791005003', 'male', date '1993-03-03');
        mid uuid;
        v_when timestamptz;
begin
  mid := tests.make_match(w, m);
  perform tests.as_user(w);
  perform public.send_message(mid, 'Salam');
  perform tests.as_admin();
  perform tests.expect_eq(w = any(tests.suggested(m2)), true, 'vorher sichtbar');

  -- w beantragt die Löschung
  perform tests.as_user(w);
  v_when := public.request_account_deletion();
  perform tests.as_admin();
  perform tests.expect_eq(v_when::date, (now() + interval '30 days')::date, 'endgültig in 30 Tagen');
  perform tests.expect_eq((select count(*) from public.matches where id = mid), 0::bigint, 'Match weg (auch beim anderen)');
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 0::bigint, 'Chat weg');
  perform tests.expect_eq((select count(*) from public.likes where w in (from_id, to_id)), 0::bigint, 'Interesse weg');
  perform tests.expect_eq(w = any(tests.suggested(m2)), false, 'sofort unsichtbar');

  -- w kann nichts mehr tun
  perform tests.as_user(w);
  perform tests.expect_error('select * from public.get_daily_suggestions()', 'account_deleting', 'in Löschung: keine Vorschläge');
  perform tests.expect_error(format('select * from public.express_interest(%L)', m2), 'account_deleting', 'in Löschung: kein Interesse');

  -- die App kann die Löschung nicht selbst umgehen oder fremde Konten löschen
  perform tests.expect_error(format('update public.profiles set deletion_requested_at = null where id = %L', w), 'permission denied', 'Feld nicht direkt änderbar');
  perform tests.as_user(m);
  perform public.cancel_account_deletion();   -- wirkt nur aufs eigene Konto
  perform tests.as_admin();
  perform tests.expect_eq((select deletion_requested_at is not null from public.profiles where id = w), true, 'Fremde können nicht zurücknehmen');

  -- endgültig löschen darf nur der Dienst
  perform tests.as_user(w);
  perform tests.expect_error('select * from public.purge_due_accounts()', 'permission denied', 'App: keine Löschliste');
  perform tests.expect_error('select * from public.purge_trash()', 'permission denied', 'App: kein Papierkorb');
  perform tests.as_anon();
  perform tests.expect_error('select public.request_account_deletion()', 'permission denied', 'Besucher: kein Löschen');
  perform tests.as_admin();

  -- erst nach 30 Tagen auf der Löschliste
  perform tests.expect_eq(w = any(array(select public.purge_due_accounts(100))), false, 'noch nicht fällig');
  update public.profiles set deletion_requested_at = now() - interval '31 days' where id = w;
  perform tests.expect_eq(w = any(array(select public.purge_due_accounts(100))), true, 'nach 30 Tagen fällig');
  perform tests.as_user(w);
  perform tests.expect_eq(public.cancel_account_deletion(), false, 'nach 30 Tagen nicht mehr behalten');

  -- innerhalb der Frist: «Konto behalten»
  perform tests.as_admin();
  update public.profiles set deletion_requested_at = now() - interval '2 days' where id = w;
  perform tests.as_user(w);
  perform tests.expect_eq(public.cancel_account_deletion(), true, 'Konto behalten');
  perform tests.as_admin();
  perform tests.expect_eq(w = any(tests.suggested(m2)), true, 'nach Behalten wieder sichtbar');

  -- auch ein gesperrtes Konto darf sich löschen
  update public.profiles set account_status = 'banned' where id = m2;
  perform tests.as_user(m2);
  perform public.request_account_deletion();
  perform tests.as_admin();
  perform tests.expect_eq((select deletion_requested_at is not null from public.profiles where id = m2), true, 'gesperrt: löschen geht');
end $$;

-- TEST: Nummern-Sperre: 1. Sperre → letzte Chance, 2. Sperre → Nummer dauerhaft gesperrt
do $$
declare a  uuid := tests.complete_user('41791005101', 'male');
        a2 uuid;
        n  uuid := tests.complete_user('41791005102', 'male');
        n2 uuid;
begin
  -- normales Konto: kein Fingerabdruck, Neuanmeldung ohne Warnung
  delete from auth.users where id = n;
  n2 := tests.registered('41791005102', 'male');
  perform tests.expect_eq((select last_chance from public.profiles where id = n2), false, 'normal gelöscht: keine Warnung');
  perform tests.expect_eq((select count(*) from private.phone_strikes
                            where phone_hash = private.strike_hash('41791005102')), 0::bigint, 'normal: kein Fingerabdruck');

  -- 1. Sperre, dann gelöscht → Neuanmeldung mit Warnung
  update public.profiles set account_status = 'banned' where id = a;
  perform tests.expect_eq(private.phone_strike_count('41791005101'), 1, 'Sperre gezählt');
  perform tests.expect_eq((select count(*) from private.phone_strikes where phone_hash like '%41791005101%'), 0::bigint, 'Nummer nicht lesbar gespeichert');
  delete from auth.users where id = a;
  a2 := tests.registered('41791005101', 'male');
  perform tests.expect_eq((select last_chance and last_chance_seen_at is null from public.profiles where id = a2), true, 'letzte Chance: Warnung offen');
  perform tests.as_user(a2);
  perform tests.expect_eq(public.my_phone_blocked(), false, 'noch nicht dauerhaft gesperrt');
  perform public.acknowledge_last_chance();
  perform tests.as_admin();
  perform tests.expect_eq((select last_chance_seen_at is not null from public.profiles where id = a2), true, 'Warnung gelesen');

  -- 2. Sperre → dauerhaft gesperrt, auch nach dem Löschen
  update public.profiles set account_status = 'banned' where id = a2;
  perform tests.expect_eq(private.phone_strike_count('+41 79 100 51 01'), 2, '2 Sperren (Schreibweise egal)');
  delete from auth.users where id = a2;
  a2 := tests.new_user('41791005101');
  perform tests.as_user(a2);
  perform tests.expect_eq(public.my_phone_blocked(), true, 'Nummer dauerhaft gesperrt');
  perform tests.expect_error($q$select public.complete_registration('male', date '1995-05-05', array['terms','privacy','faith_data']::public.consent_kind[])$q$,
                             'phone_blocked', 'Neuanmeldung abgelehnt');
  perform tests.expect_error('select * from private.phone_strikes', 'permission denied', 'App: Fingerabdrücke unlesbar');
  perform tests.as_admin();

  -- Entsperren (Irrtum) zählt zurück
  n2 := tests.complete_user('41791005103', 'male');
  update public.profiles set account_status = 'banned' where id = n2;
  update public.profiles set account_status = 'active' where id = n2;
  perform tests.expect_eq(private.phone_strike_count('41791005103'), 0, 'Entsperren zählt zurück');
end $$;
