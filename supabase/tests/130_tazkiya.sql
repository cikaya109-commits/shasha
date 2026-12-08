-- TEST: Tazkiya: höchstens 3 Einladungen, Link nur einmal sichtbar, Zurückziehen gibt Platz frei
do $$
declare w  uuid := tests.complete_user('41791001301', 'female');
        o  uuid := tests.complete_user('41791001302', 'female');
        i1 uuid; t1 text; i2 uuid;
begin
  perform tests.as_user(w);
  select id, token into i1, t1 from public.create_endorsement_invite('Imam Yusuf');
  perform tests.expect_eq(char_length(t1) >= 40, true, 'langer zufälliger Link');
  select id into i2 from public.create_endorsement_invite('Frau Keller');
  perform public.create_endorsement_invite('Nachbarin');
  perform tests.expect_error('select public.create_endorsement_invite(''Vierte'')', 'too_many_invites', 'höchstens 3');
  perform tests.expect_error('select public.create_endorsement_invite(''ruf 079 123 45 67'')', 'text_not_allowed', 'keine Nummer im Namen');
  perform tests.expect_error('select token_hash from public.endorsement_invites', 'permission denied', 'Fingerabdruck nicht lesbar');
  perform tests.expect_eq((select count(*) from public.endorsement_invites), 3::bigint, 'eigene Einladungen sichtbar');
  perform public.revoke_endorsement_invite(i2);
  perform public.create_endorsement_invite('Lehrerin');
  perform tests.expect_eq((select count(*) from public.endorsement_invites where status = 'sent'), 3::bigint, 'Platz nach Zurückziehen frei');
  perform tests.expect_error(format('insert into public.endorsement_invites (user_id, token_hash, name) values (%L, %L, %L)', w, 'x', 'y'), 'permission denied', 'nicht direkt anlegen');
  perform tests.as_user(o);
  perform tests.expect_eq((select count(*) from public.endorsement_invites), 0::bigint, 'fremde Einladungen unsichtbar');
  perform public.revoke_endorsement_invite(i1);       -- fremde: nichts passiert
  execute 'reset role';
  perform tests.expect_eq((select status from public.endorsement_invites where id = i1), 'sent', 'fremde Einladung unverändert');
end $$;

-- TEST: Tazkiya: Empfehlung abgeben mit allen Regeln (Familie, eigene Nummer, Text, Jahre, Ablauf)
do $$
declare w  uuid := tests.complete_user('41791001311', 'female');
        t1 text; t2 text; t3 text; e uuid;
        txt text := 'Ich kenne sie aus der Moschee, sie ist ehrlich und zuverlässig.';
begin
  perform tests.as_user(w);
  select token into t1 from public.create_endorsement_invite('Imam');
  select token into t2 from public.create_endorsement_invite('Chef');
  execute 'reset role';
  perform tests.expect_eq((select state from public.endorsement_invite_info(t1)), 'open', 'Link offen');
  perform tests.expect_eq((select first_name from public.endorsement_invite_info(t1)), 'Test', 'Vorname sichtbar');
  perform tests.expect_eq((select count(*) from public.endorsement_invite_info('falsch')), 0::bigint, 'falscher Link: nichts');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, false)', t1, '41791009999', 'Yusuf', 'Ahmadi', 'imam_teacher', txt), 'family_not_allowed', 'Familie ausgeschlossen');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, true)', t1, '+41 79 100 13 11', 'Yusuf', 'Ahmadi', 'imam_teacher', txt), 'own_phone', 'eigene Nummer');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 0, %L, true)', t1, '41791009999', 'Yusuf', 'Ahmadi', 'imam_teacher', txt), 'invalid_years', 'Jahre ab 1');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, true)', t1, '41791009999', 'Yusuf', 'Ahmadi', 'imam_teacher', 'kurz'), 'invalid_text', 'Text zu kurz');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, true)', t1, '41791009999', 'Yusuf', 'Ahmadi', 'imam_teacher', txt || ' Ruf an: 079 123 45 67'), 'contact_not_allowed', 'keine Nummer im Text');
  e := public.redeem_endorsement(t1, '0041 79 100 99 99', 'Yusuf', 'Ahmadi', 'imam_teacher', 5, txt, true);
  perform tests.expect_eq((select endorser_name from public.endorsements where id = e), 'Yusuf A.', 'Vorname mit Initiale');
  perform tests.expect_eq((select status from public.endorsement_invites where token_hash = private.token_hash(t1)), 'used', 'Link verbraucht');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, true)', t1, '41791008888', 'Ali', 'Kaya', 'employer', txt), 'invalid_invite', 'Link nur einmal');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, true)', t2, '41791009999', 'Yusuf', 'Ahmadi', 'employer', txt), 'already_endorsed', 'gleiche Nummer nur einmal pro Person');
  update public.endorsement_invites set expires_at = now() - interval '1 minute' where token_hash = private.token_hash(t2);
  perform tests.expect_eq((select state from public.endorsement_invite_info(t2)), 'expired', 'abgelaufen erkannt');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 5, %L, true)', t2, '41791008888', 'Ali', 'Kaya', 'employer', txt), 'invite_expired', 'abgelaufen');
  -- Erinnern: neuer Link, alter gilt nicht mehr
  perform tests.as_user(w);
  select token into t3 from public.renew_endorsement_invite((select id from public.endorsement_invites where name = 'Chef'));
  execute 'reset role';
  perform tests.expect_eq((select count(*) from public.endorsement_invite_info(t2)), 0::bigint, 'alter Link ungültig');
  perform tests.expect_eq((select state from public.endorsement_invite_info(t3)), 'open', 'neuer Link offen');
  perform tests.expect_eq((select count(*) from public.endorsements where endorser_phone_hash like '%41791009999%'), 0::bigint, 'Nummer nicht im Klartext');
end $$;

-- TEST: Tazkiya: eine Nummer bürgt für höchstens 5 Personen
do $$
declare u uuid; t text; i integer;
        txt text := 'Ich kenne diese Person seit Jahren als ehrlich und hilfsbereit.';
begin
  for i in 1..6 loop
    u := tests.complete_user('4179100132' || i, 'female');
    perform tests.as_user(u);
    select token into t from public.create_endorsement_invite('Nachbar');
    execute 'reset role';
    if i <= 5 then
      perform public.redeem_endorsement(t, '41791007777', 'Omar', 'Said', 'neighborhood', 3, txt, true);
    else
      perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 3, %L, true)', t, '41791007777', 'Omar', 'Said', 'neighborhood', txt), 'phone_limit', '6. Empfehlung abgelehnt');
    end if;
  end loop;
end $$;

-- TEST: Tazkiya: wer was sieht (Text erst nach Match, Ausblenden, gesperrte Bürgen)
do $$
declare w  uuid := tests.complete_user('41791001331', 'female');
        m  uuid := tests.complete_user('41791001332', 'male');
        s  uuid := tests.complete_user('41791001333', 'male');
        x  uuid := tests.complete_user('41791001334', 'male');
        b  uuid := tests.registered('41791001335', 'male');
        t1 text; t2 text; e1 uuid; e2 uuid;
        txt text := 'Sie hat bei uns gearbeitet und war immer ehrlich und pünktlich.';
begin
  perform tests.as_user(w);
  select token into t1 from public.create_endorsement_invite('Chef');
  select token into t2 from public.create_endorsement_invite('Bürge');
  execute 'reset role';
  e1 := public.redeem_endorsement(t1, '41791006666', 'Hans', 'Meier', 'employer', 4, txt, true);
  e2 := public.redeem_endorsement(t2, '41791001335', 'Bilal', 'Kaya', 'family_friend', 10, txt, true);   -- Nummer von b
  perform tests.make_match(w, m);
  perform tests.expect_eq(w = any(tests.suggested(s)), true, 's bekommt w vorgeschlagen');

  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.get_endorsements(w) where text is not null), 2::bigint, 'Match sieht Texte');
  perform tests.expect_eq((select count(*) from public.endorsements), 0::bigint, 'Tabelle fremder Empfehlungen gesperrt');
  perform tests.expect_error('select endorser_phone_hash from public.endorsements', 'permission denied', 'Fingerabdruck nicht lesbar');
  perform tests.as_user(s);
  perform tests.expect_eq((select count(*) from public.get_endorsements(w)), 2::bigint, 'Vorschlag sieht Abzeichen-Angaben');
  perform tests.expect_eq((select count(*) from public.get_endorsements(w) where text is not null), 0::bigint, 'Vorschlag sieht keinen Text');
  perform tests.as_user(x);
  perform tests.expect_eq((select count(*) from public.get_endorsements(w)), 0::bigint, 'Fremde sehen nichts');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 1, %L, true)', 'x', '41790000000', 'A', 'B', 'study', txt), 'permission denied', 'App kann nicht selbst einlösen');
  perform tests.expect_error('select * from public.endorsement_invite_info(''x'')', 'permission denied', 'App kann Links nicht prüfen');

  -- Ausblenden: andere sehen es nicht mehr, die Person selbst schon; Text nie änderbar
  perform tests.as_user(w);
  perform public.set_endorsement_visible(e1, false);
  perform tests.expect_eq((select count(*) from public.get_endorsements(w)), 2::bigint, 'selbst sieht alle');
  perform tests.expect_error(format('update public.endorsements set text = %L where id = %L', 'neu', e1), 'permission denied', 'Text nicht änderbar');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.get_endorsements(w)), 1::bigint, 'ausgeblendet für andere weg');
  perform tests.as_user(x);
  perform public.set_endorsement_visible(e1, true);          -- fremde Empfehlung: nichts passiert
  execute 'reset role';
  perform tests.expect_eq((select is_visible from public.endorsements where id = e1), false, 'fremdes Einblenden wirkungslos');

  -- Bürge wird gesperrt → seine Empfehlung zur Prüfung markiert und für andere unsichtbar
  update public.profiles set account_status = 'banned' where id = b;
  perform tests.expect_eq((select flagged from public.endorsements where id = e2), true, 'Empfehlung des Gesperrten markiert');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.get_endorsements(w)), 0::bigint, 'markiert für andere weg');
  execute 'reset role';
end $$;
