-- TEST: Interesse mit Nachricht: Guthaben vom Server, Prüfung des Satzes, Empfängerin sieht und antwortet ohne Gold
do $$
declare m  uuid := tests.complete_user('41791004101', 'male');
        w  uuid := tests.complete_user('41791004102', 'female');
        w2 uuid := tests.complete_user('41791004103', 'female');
        r  jsonb;
        st record;
        mm record;
begin
  -- App kann kein Guthaben anlegen, Tabellen nicht lesen
  perform tests.as_user(m);
  perform tests.expect_error(format('select public.record_note_purchase(%L, %L, %L, %L)', m, 'tx', 'ch.unickat.shayra.note.1', 'app_store'),
                             'permission denied', 'App schreibt kein Guthaben gut');
  perform tests.expect_error('select * from private.interest_notes', 'permission denied', 'Tabelle direkt: nein');
  select * into st from public.get_note_status();
  perform tests.expect_eq(st.credits, 0, 'kein Guthaben');
  perform tests.expect_eq(st.gold_free, false, 'ohne Gold nichts gratis');

  -- Ohne Guthaben: nein (und Vorschläge laden)
  perform public.get_daily_suggestions();
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.daily_suggestions where user_id = m and suggested_id in (w, w2)), 2::bigint, 'beide vorgeschlagen');
  perform tests.as_user(m);
  perform tests.expect_eq(public.express_interest_with_note(w, 'Assalamu alaikum, dein Profil gefällt mir.')->>'error', 'no_credits', 'ohne Guthaben: nein');

  -- Kauf (Server): 3 Stück; gleicher Kauf zählt nur einmal
  perform tests.as_admin();
  perform tests.expect_eq(public.record_note_purchase(m, 'tx-3', 'ch.unickat.shayra.note.3', 'play_store'), 3, '3 gutgeschrieben');
  perform tests.expect_eq(public.record_note_purchase(m, 'tx-3', 'ch.unickat.shayra.note.3', 'play_store'), 0, 'gleicher Kauf: nichts');
  perform tests.expect_eq(public.record_note_purchase(m, 'tx-sb', 'ch.unickat.shayra.note.1', 'app_store', true), 0, 'Testkauf normales Konto: nichts');
  perform tests.expect_error(format('select public.record_note_purchase(%L, %L, %L, %L)', m, 'tx-g', 'ch.unickat.shayra.gift.1m', 'app_store'),
                             'not_a_note', 'Geschenk ist keine Nachricht');

  -- Satz wird geprüft (Guthaben bleibt)
  perform tests.as_user(m);
  perform tests.expect_eq(public.express_interest_with_note(w, 'x')->>'error', 'note_length', 'zu kurz');
  perform tests.expect_eq(public.express_interest_with_note(w, repeat('a', 151))->>'error', 'note_length', 'zu lang');
  perform tests.expect_eq(public.express_interest_with_note(w, 'Schreib mir auf 079 123 45 67')->>'error', 'note_contact', 'Telefonnummer: nein');
  perform tests.expect_eq(public.express_interest_with_note(w, 'meine mail ist test@example.com')->>'error', 'note_contact', 'E-Mail: nein');
  perform tests.expect_eq((select g.credits from public.get_note_status() g), 3, 'Guthaben unverändert');

  -- Senden
  r := public.express_interest_with_note(w, '  Assalamu alaikum, mir gefällt, dass dir Familie wichtig ist.  ');
  perform tests.expect_eq(r->>'ok', 'true', 'gesendet');
  perform tests.expect_eq(r->>'source', 'credit', 'vom Guthaben');
  perform tests.expect_eq((select g.credits from public.get_note_status() g), 2, 'Guthaben -1');
  perform tests.expect_eq((select count(*) from public.likes where from_id = m and to_id = w and action = 'interest'), 1::bigint, 'Interesse gespeichert');
  perform tests.expect_eq(public.express_interest_with_note(w, 'Nochmals hallo zusammen')->>'error', 'note_already', 'nur eine pro Person');

  -- Empfängerin ohne Gold: sieht Person + Satz, Liste «alle» bleibt Gold
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.get_interest_notes()), 1::bigint, 'sieht die Nachricht');
  perform tests.expect_eq((select n.note from public.get_interest_notes() n), 'Assalamu alaikum, mir gefällt, dass dir Familie wichtig ist.', 'Satz gesäubert');
  perform tests.expect_eq((select n.id from public.get_interest_notes() n), m, 'richtige Person');
  perform tests.expect_error('select * from public.get_admirers()', 'gold_required', 'ganze Liste weiterhin nur Gold');
  -- andere sehen nichts
  perform tests.as_user(w2);
  perform tests.expect_eq((select count(*) from public.get_interest_notes()), 0::bigint, 'fremde Nachricht unsichtbar');

  -- Antworten ohne Gold → Match
  perform tests.as_user(w);
  select * into mm from public.express_interest(m);
  perform tests.expect_eq(mm.matched, true, 'Antwort ergibt Match');
  perform tests.expect_eq((select count(*) from public.get_interest_notes()), 0::bigint, 'nach Match nicht mehr in der Liste');

  -- Nach Match: Nachricht nicht nötig
  perform tests.as_user(m);
  perform tests.expect_eq(public.express_interest_with_note(w, 'Hallo nochmals hier')->>'error', 'note_not_needed', 'Match: nicht nötig');

  -- Rückerstattung: Guthaben weg (nicht unter 0)
  perform tests.as_admin();
  perform tests.expect_eq(public.void_note_purchase('tx-3'), true, 'erstattet');
  perform tests.expect_eq(public.void_note_purchase('tx-3'), false, 'nur einmal');
  perform tests.expect_eq((select balance from private.note_credits where user_id = m), 0, 'Guthaben 0, nicht negativ');

  perform tests.as_anon();
  perform tests.expect_error(format('select public.express_interest_with_note(%L, %L)', w, 'Hallo du da'), 'permission denied', 'Besucher: nein');
  perform tests.expect_error('select * from public.get_interest_notes()', 'permission denied', 'Besucher: keine Liste');
  perform tests.as_admin();
  execute 'reset role';
end $$;

-- TEST: Interesse mit Nachricht: Gold 1 pro Woche gratis, ausgeblendete Nachricht, Testkauf für Testkonto, Notschalter
do $$
declare g  uuid := tests.complete_user('41791004111', 'male');
        w1 uuid := tests.complete_user('41791004112', 'female');
        w2 uuid := tests.complete_user('41791004113', 'female');
        w3 uuid := tests.complete_user('41791004114', 'female');
        t  uuid := tests.complete_user('41791004115', 'male');
        st record;
begin
  perform tests.as_admin();
  perform public.apply_subscription(g, 'gold_1m', 'app_store', 'active', now() + interval '20 days', true);
  update public.profiles set is_tester = true where id = t;
  perform tests.expect_eq(public.record_note_purchase(t, 'tx-sbt', 'ch.unickat.shayra.note.1', 'app_store', true), 1, 'Testkauf Testkonto: zählt');

  perform tests.as_user(g);
  perform public.get_daily_suggestions();
  select * into st from public.get_note_status();
  perform tests.expect_eq(st.gold_free, true, 'Gold: 1 frei');
  perform tests.expect_eq(public.express_interest_with_note(w1, 'Salam, schönes Profil hast du.')->>'source', 'gold_week', 'Gold-Nachricht');
  select * into st from public.get_note_status();
  perform tests.expect_eq(st.gold_free, false, 'diese Woche verbraucht');
  perform tests.expect_eq(st.next_free_at > now() + interval '6 days', true, 'nächste in 7 Tagen');
  perform tests.expect_eq(public.express_interest_with_note(w2, 'Salam, schönes Profil hast du.')->>'error', 'no_credits', 'zweite: Guthaben nötig');

  -- nach 7 Tagen wieder frei
  perform tests.as_admin();
  update private.interest_notes set created_at = now() - interval '8 days' where from_id = g;
  perform tests.as_user(g);
  perform tests.expect_eq(public.express_interest_with_note(w2, 'Salam, schönes Profil hast du.')->>'source', 'gold_week', 'nach 7 Tagen wieder frei');

  -- Verwaltung blendet aus → Empfängerin sieht nichts mehr und kann ohne Gold nicht antworten
  perform tests.as_user(w2);
  perform tests.expect_eq((select count(*) from public.get_interest_notes()), 1::bigint, 'sichtbar');
  perform tests.as_admin();
  update private.interest_notes set hidden_at = now() where from_id = g and to_id = w2;
  perform tests.as_user(w2);
  perform tests.expect_eq((select count(*) from public.get_interest_notes()), 0::bigint, 'ausgeblendet');
  perform tests.expect_error(format('select * from public.express_interest(%L)', g), 'not_available', 'ohne Gold keine Antwort mehr');
  perform tests.expect_error(format('select public.admin_hide_interest_note(%L, %L)', g, w2), 'admin_required', 'nur Verwaltung');

  -- Notschalter
  perform tests.as_admin();
  update public.app_config set value = 'false' where key = 'note_enabled';
  perform tests.as_user(t);
  perform public.get_daily_suggestions();
  perform tests.expect_eq(public.express_interest_with_note(w3, 'Salam, schönes Profil hast du.')->>'error', 'note_off', 'ausgeschaltet');
  perform tests.as_admin();
  execute 'reset role';
end $$;
