-- TEST: Wali: nur Frauen, höchstens 2, Link einmal und 7 Tage, eigene Nummer ohne Profil
do $$
declare w   uuid := tests.complete_user('41791009001', 'female');
        m   uuid := tests.complete_user('41791009002', 'male', date '1993-03-03');
        g1  uuid := tests.new_user('41791009101');
        g2  uuid := tests.new_user('41791009102');
        tok text; tok2 text; tok3 text; gid uuid; gid3 uuid;
        info jsonb;
begin
  perform tests.as_user(m);
  perform tests.expect_error('select * from public.guardian_invite(''father'')', 'women_only', 'Männer: kein Wali');
  perform tests.as_user(w);
  perform tests.expect_error('select * from public.guardian_invite(''boss'')', 'invalid_relation', 'unbekannte Beziehung');
  select i.token, i.id into tok, gid from public.guardian_invite('father') i;
  select i.token into tok2 from public.guardian_invite('brother') i;
  perform tests.expect_error('select * from public.guardian_invite(''uncle'')', 'too_many_guardians', 'höchstens 2');
  perform tests.expect_error('select * from public.guardians', 'permission denied', 'Tabelle nicht direkt lesbar');
  perform tests.expect_eq(jsonb_array_length(public.my_guardians()), 2, 'zwei Einladungen');

  -- Link prüfen: ohne Anmeldung nicht, angemeldet (Wali ohne Profil) ja
  perform tests.as_anon();
  perform tests.expect_error(format('select public.guardian_invite_info(%L)', tok), 'permission denied', 'Besucher: prüfen nein');
  perform tests.expect_error(format('select public.accept_guardian_invite(%L)', tok), 'permission denied', 'Besucher: annehmen nein');
  perform tests.as_user(g1);
  info := public.guardian_invite_info(tok);
  perform tests.expect_eq(info->>'state', 'open', 'Link offen');
  perform tests.expect_eq(info->>'relation', 'father', 'Beziehung');
  perform tests.expect_eq(public.guardian_invite_info('falsch')->>'state', 'invalid', 'falscher Link');

  -- Wer ein Heiratsprofil hat, kann nicht Wali sein
  perform tests.as_user(m);
  perform tests.expect_error(format('select public.accept_guardian_invite(%L)', tok), 'has_profile', 'mit Profil: nein');
  -- Annehmen
  perform tests.as_user(g1);
  perform public.accept_guardian_invite(tok);
  perform public.accept_guardian_invite(tok);   -- zweimal tippen: ok
  perform tests.as_user(g2);
  perform tests.expect_error(format('select public.accept_guardian_invite(%L)', tok), 'invite_used', 'Link nur einmal');
  perform tests.as_user(g1);
  perform tests.expect_error(format('select public.accept_guardian_invite(%L)', tok2), 'already_guardian', 'gleiche Person nicht doppelt');
  perform tests.as_user(g2);
  perform tests.expect_eq(public.guardian_invite_info(tok)->>'state', 'used', 'Link verbraucht');
  perform tests.expect_eq(public.guardian_invite_info(tok)->>'first_name', null::text, 'verbrauchter Link zeigt keinen Namen');

  -- abgelaufen
  perform tests.as_admin();
  update public.guardians set expires_at = now() - interval '1 minute' where token_hash = private.token_hash(tok2);
  perform tests.as_user(g2);
  perform tests.expect_error(format('select public.accept_guardian_invite(%L)', tok2), 'invite_expired', 'abgelaufen');
  -- abgelaufene Einladung belegt keinen Platz mehr
  perform tests.as_user(w);
  select i.token, i.id into tok3, gid3 from public.guardian_invite('uncle') i;
  perform tests.expect_eq((select count(*) from jsonb_array_elements(public.my_guardians()) x where x->>'status' = 'active'), 1::bigint, 'ein aktiver Wali');
  perform tests.expect_eq((select x->>'phone_end' from jsonb_array_elements(public.my_guardians()) x where x->>'status' = 'active'), '01', 'nur Ende der Nummer');
  -- Einladung zurückziehen
  perform tests.expect_eq(public.remove_guardian(gid3), true, 'Einladung zurückgezogen');
  perform tests.as_user(g2);
  perform tests.expect_error(format('select public.accept_guardian_invite(%L)', tok3), 'invalid_invite', 'zurückgezogener Link');
  perform tests.as_admin();
end $$;

-- TEST: Wali: liest nur ab Beitritt, nur lesen, Gegenüber sieht «Wali liest mit», entfernen wirkt sofort
do $$
declare w   uuid := tests.complete_user('41791009201', 'female');
        m   uuid := tests.complete_user('41791009202', 'male', date '1993-03-03');
        m2  uuid := tests.complete_user('41791009203', 'male', date '1993-03-03');
        w2  uuid := tests.complete_user('41791009204', 'female');
        g   uuid := tests.new_user('41791009301');
        x   uuid := tests.new_user('41791009302');
        mid uuid; mid2 uuid; other uuid;
        tok text; gid uuid; ov jsonb; msgs jsonb;
begin
  mid := tests.make_match(w, m);
  other := tests.make_match(w2, m2);     -- fremder Chat
  perform tests.as_user(w);
  perform public.send_message(mid, 'Vorher geschrieben');
  perform tests.as_user(m);
  perform tests.expect_eq(public.chat_wali_active(mid), false, 'noch kein Wali');

  perform tests.as_user(w);
  select i.token, i.id into tok, gid from public.guardian_invite('father') i;
  perform tests.as_user(g);
  perform public.accept_guardian_invite(tok);
  perform tests.as_admin();
  update public.guardians set accepted_at = clock_timestamp() where id = gid;   -- genau jetzt beigetreten
  perform pg_sleep(0.01);

  perform tests.as_user(m);
  perform public.send_message(mid, 'Nachher von ihm');
  perform tests.expect_eq(public.chat_wali_active(mid), true, 'Gegenüber sieht: Wali liest mit');
  perform tests.as_user(w);
  perform public.send_message(mid, 'Nachher von ihr');
  perform tests.expect_eq(public.chat_wali_active(mid), true, 'sie sieht es auch');
  perform tests.as_user(m2);
  perform tests.expect_eq(public.chat_wali_active(mid), false, 'Fremde erfahren nichts');

  perform tests.as_user(g);
  ov := public.guardian_overview();
  perform tests.expect_eq(jsonb_array_length(ov), 1, 'begleitet eine Frau');
  perform tests.expect_eq(jsonb_array_length(ov->0->'chats'), 1, 'ein Chat');
  msgs := public.guardian_messages(gid, mid);
  perform tests.expect_eq(jsonb_array_length(msgs), 2, 'nur Nachrichten ab Beitritt');
  perform tests.expect_eq(msgs::text like '%Vorher geschrieben%', false, 'nichts von vorher');
  perform tests.expect_eq((msgs->0->>'from_her')::boolean, false, 'erste von ihm');
  perform tests.expect_error(format('select public.guardian_messages(%L, %L)', gid, other), 'not_available', 'fremder Chat: nein');
  perform tests.expect_error(format('select public.send_message(%L, ''Hallo'')', mid), 'not_registered', 'Wali kann nicht schreiben');
  perform tests.expect_eq((select count(*) from public.messages), 0::bigint, 'Nachrichten nicht direkt lesbar');

  -- andere Person mit dem gleichen Link-Wissen: nichts
  perform tests.as_user(x);
  perform tests.expect_error(format('select public.guardian_messages(%L, %L)', gid, mid), 'not_available', 'andere Person: nein');
  perform tests.expect_eq(public.guardian_overview(), '[]'::jsonb, 'andere Person: leere Übersicht');

  -- Entfernen wirkt sofort
  perform tests.as_user(w);
  perform tests.expect_eq(public.remove_guardian(gid), true, 'entfernt');
  perform tests.as_user(g);
  perform tests.expect_error(format('select public.guardian_messages(%L, %L)', gid, mid), 'not_available', 'nach Entfernen: nichts');
  perform tests.expect_eq(public.guardian_overview(), '[]'::jsonb, 'Übersicht leer');
  perform tests.as_user(m);
  perform tests.expect_eq(public.chat_wali_active(mid), false, 'Abzeichen weg');
  perform tests.as_user(w);
  perform tests.expect_eq(jsonb_array_length(public.export_my_data()->'guardians'), 1, 'im Daten-Export');
  perform tests.as_admin();
end $$;

-- TEST: Wali: wer sich selbst ein Heiratsprofil anlegt, ist nicht mehr Wali
do $$
declare w   uuid := tests.complete_user('41791009201', 'female');
        g   uuid := tests.new_user('41791009202');
        tok text;
begin
  perform tests.as_user(w);
  select i.token into tok from public.guardian_invite('brother') i;
  perform tests.as_user(g);
  perform public.accept_guardian_invite(tok);
  perform tests.expect_eq(jsonb_array_length(public.guardian_overview()), 1, 'ist Wali');
  perform public.complete_registration('male', date '1990-01-01', array['terms', 'privacy', 'faith_data']::public.consent_kind[]);
  perform tests.expect_eq(public.guardian_overview(), '[]'::jsonb, 'mit eigenem Profil: kein Wali mehr');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from jsonb_array_elements(public.my_guardians()) x where x->>'status' = 'active'), 0::bigint, 'Frau sieht: kein aktiver Wali');
  perform tests.as_admin();
end $$;
