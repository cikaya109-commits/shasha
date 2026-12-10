-- TEST: Daten herunterladen: nur eigene Daten, keine fremden Nachrichten, nicht wer gemeldet hat, 1x pro Tag
do $$
declare w   uuid := tests.complete_user('41791007001', 'female');
        m   uuid := tests.complete_user('41791007002', 'male', date '1993-03-03');
        mid uuid;
        d   jsonb;
begin
  mid := tests.make_match(w, m);
  perform tests.as_user(w);
  perform public.send_message(mid, 'Meine eigene Nachricht');
  perform tests.as_user(m);
  perform public.send_message(mid, 'Nachricht von ihm');
  perform tests.as_admin();
  insert into public.reports (reporter_id, reported_id, reason) values (m, w, 'fake');   -- m meldet w

  perform tests.as_user(w);
  d := public.export_my_data();
  perform tests.expect_eq(d->'account'->>'phone', '41791007001', 'eigene Nummer');
  perform tests.expect_eq(d->'profile'->>'id', w::text, 'eigenes Profil');
  perform tests.expect_eq(d->'profile' ? 'is_tester', false, 'keine internen Felder');
  perform tests.expect_eq(jsonb_array_length(d->'messages_sent'), 1, 'nur eigene Nachrichten');
  perform tests.expect_eq(d->'messages_sent'->0->>'text', 'Meine eigene Nachricht', 'Text der eigenen Nachricht');
  perform tests.expect_eq(d::text like '%Nachricht von ihm%', false, 'keine fremden Nachrichten');
  perform tests.expect_eq(jsonb_array_length(d->'matches'), 1, 'Match mit Vorname');
  perform tests.expect_eq(jsonb_array_length(d->'reports_made'), 0, 'nicht, wer mich gemeldet hat');
  perform tests.expect_eq(d::text like '%' || m::text || '%', false, 'keine IDs anderer Personen');
  perform tests.expect_eq(jsonb_array_length(d->'account'->'consents'), 3, 'Zustimmungen');
  perform tests.expect_eq(jsonb_array_length(d->'photos') >= 1, true, 'Fotos aufgelistet');

  -- 1x pro Tag
  perform tests.expect_error('select public.export_my_data()', 'export_limit', 'zweites Mal am selben Tag: nein');
  -- fremde Funktionen nur für den Server
  perform tests.expect_error(format('select public.export_saved(%L, %L)', w, 'x'), 'permission denied', 'App: export_saved nein');
  perform tests.expect_error(format('select public.export_failed(%L)', w), 'permission denied', 'App: export_failed nein');
  perform tests.expect_error('select * from private.data_exports', 'permission denied', 'Liste nicht lesbar');
  perform tests.as_anon();
  perform tests.expect_error('select public.export_my_data()', 'permission denied', 'Besucher: nichts');
  perform tests.as_admin();

  -- Datei nach 24 h in den Papierkorb
  update private.data_exports set path = w::text || '/a.zip', created_at = now() - interval '25 hours' where user_id = w;
  perform private.expire_exports();
  perform tests.expect_eq((select count(*) from private.storage_trash where bucket = 'exports' and path = w::text || '/a.zip'), 1::bigint, 'alte Datei vorgemerkt');
  perform tests.expect_eq((select path from private.data_exports where user_id = w), null::text, 'Pfad vergessen');
  -- nach 24 h wieder erlaubt
  perform tests.as_user(w);
  perform public.export_my_data();
  perform tests.as_admin();
end $$;

-- TEST: Daten herunterladen: eigene Sprachnachrichten mit Speicherort, fremde nicht
do $$
declare w   uuid := tests.complete_user('41791007011', 'female');
        m   uuid := tests.complete_user('41791007012', 'male', date '1993-03-03');
        mid uuid;
        d   jsonb;
begin
  mid := tests.make_match(w, m);
  perform tests.as_admin();
  insert into public.messages (match_id, sender_id, type, audio_path, duration_s)
  values (mid, w, 'voice', mid || '/' || w || '/' || gen_random_uuid() || '.m4a', 12),
         (mid, m, 'voice', mid || '/' || m || '/' || gen_random_uuid() || '.m4a', 7);

  perform tests.as_user(w);
  d := public.export_my_data();
  perform tests.expect_eq(jsonb_array_length(d->'messages_sent'), 1, 'nur die eigene Sprachnachricht');
  perform tests.expect_eq(d->'messages_sent'->0->>'type', 'voice', 'Typ Sprachnachricht');
  perform tests.expect_eq(split_part(d->'messages_sent'->0->>'audio_path', '/', 2), w::text, 'Speicherort im eigenen Ordner');
  perform tests.expect_eq(d::text like '%' || m::text || '%', false, 'kein Pfad der anderen Person');
  perform tests.as_admin();
end $$;
