-- Sprachnachrichten laufen nur über die Serverfunktion «voice» (mit Dienst-Rechten).
-- Hier: die Datenbank-Funktionen, die sie aufruft, und dass die App selbst nichts darf.

-- TEST: Sprachnachricht: senden über voice_send, beide dürfen abspielen, Fremde nicht
do $$
declare w uuid := tests.complete_user('41791000501', 'female');
        m uuid := tests.complete_user('41791000502', 'male');
        x uuid := tests.complete_user('41791000503', 'male');
        mid uuid := tests.make_match(w, m);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
        r public.messages;
begin
  insert into storage.objects (bucket_id, name) values ('voice', p);
  perform tests.expect_eq(public.voice_can_send(w, mid), null::text, 'darf senden');
  perform tests.expect_eq((select count(*) from public.voice_access(w, array[p])), 0::bigint, 'vor dem Senden nicht abspielbar');
  select * into r from public.voice_send(w, mid, p, 12);
  perform tests.expect_eq(r.type::text, 'voice', 'als Sprachnachricht gespeichert');
  perform tests.expect_eq(r.duration_s, 12::smallint, 'Dauer');
  perform tests.expect_eq((select count(*) from public.voice_access(w, array[p])), 1::bigint, 'Absenderin darf abspielen');
  perform tests.expect_eq((select count(*) from public.voice_access(m, array[p])), 1::bigint, 'Gegenüber darf abspielen');
  perform tests.expect_eq((select count(*) from public.voice_access(x, array[p])), 0::bigint, 'Fremder nicht');
  perform tests.expect_eq((select count(*) from public.voice_access(null, array[p])), 0::bigint, 'ohne Person nicht');
  perform tests.as_user(m);
  perform tests.expect_eq((select last_message_type::text from public.get_matches() where match_id = mid), 'voice', 'in der Liste als Sprachnachricht');
  execute 'reset role';
end $$;

-- TEST: Sprachnachricht: die App darf weder hochladen noch Dateien sehen noch die Dienst-Funktionen aufrufen
do $$
declare w uuid := tests.complete_user('41791000511', 'female');
        m uuid := tests.complete_user('41791000512', 'male');
        mid uuid := tests.make_match(w, m);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  insert into storage.objects (bucket_id, name) values ('voice', p);
  perform public.voice_send(w, mid, p, 5);
  perform tests.as_user(w);
  perform tests.expect_error(format($q$insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', %L, %L, %L)$q$,
    mid || '/' || w || '/' || gen_random_uuid() || '.m4a', w, w), 'row-level security', 'kein direktes Hochladen mehr');
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice'), 0::bigint, 'keine Datei direkt sichtbar (keine eigenen Links)');
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 5)', w, mid, p), 'permission denied', 'voice_send gesperrt');
  perform tests.expect_error(format('select public.voice_access(%L, array[%L])', w, p), 'permission denied', 'voice_access gesperrt');
  perform tests.expect_error(format('select public.voice_can_send(%L, %L)', w, mid), 'permission denied', 'voice_can_send gesperrt');
  perform tests.expect_error('select public.voice_orphans(10)', 'permission denied', 'voice_orphans gesperrt');
  execute 'reset role';
end $$;

-- TEST: Sprachnachricht: Senden prüft Pfad, Datei, Dauer und Match
do $$
declare w uuid := tests.complete_user('41791000521', 'female');
        m uuid := tests.complete_user('41791000522', 'male');
        m2 uuid := tests.complete_user('41791000523', 'male');
        x uuid := tests.complete_user('41791000524', 'male');
        mid uuid := tests.make_match(w, m);
        other uuid := tests.make_match(w, m2);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 10)', w, mid, mid || '/' || w || '/' || gen_random_uuid() || '.m4a'), 'invalid_audio', 'Datei fehlt');
  insert into storage.objects (bucket_id, name) values ('voice', p);
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 61)', w, mid, p), 'invalid_duration', '61 Sekunden');
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 0)', w, mid, p), 'invalid_duration', '0 Sekunden');
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 10)', w, other, p), 'invalid_audio', 'Datei aus anderem Match');
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 10)', x, mid, p), 'not_available', 'Fremder im fremden Match');
  perform public.voice_send(w, mid, p, 60);
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 10)', w, mid, p), 'invalid_audio', 'Datei zweimal senden');
  perform tests.expect_error(format('select public.voice_send(%L, %L, %L, 10)', m, mid, p), 'invalid_audio', 'fremde Datei als eigene senden');
  perform tests.expect_eq(public.voice_can_send(x, mid), 'not_available', 'Fremder darf nicht');
end $$;

-- TEST: Sprachnachricht: nach Blockieren nicht mehr abspielbar
do $$
declare w uuid := tests.complete_user('41791000531', 'female');
        m uuid := tests.complete_user('41791000532', 'male');
        mid uuid := tests.make_match(w, m);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  insert into storage.objects (bucket_id, name) values ('voice', p);
  perform public.voice_send(w, mid, p, 8);
  perform tests.as_user(w);
  perform public.block_user(m);
  execute 'reset role';
  perform tests.expect_eq((select count(*) from public.voice_access(m, array[p])), 0::bigint, 'blockiert → Gegenüber nicht mehr');
  perform tests.expect_eq((select count(*) from public.voice_access(w, array[p])), 0::bigint, 'blockiert → auch selbst nicht mehr');
  perform tests.expect_eq(public.voice_can_send(m, mid), 'not_available', 'kein Senden mehr');
end $$;

-- TEST: Sprachnachricht: Bremse 10 in 10 Minuten und 100 pro Tag; verwaiste Dateien werden gefunden
do $$
declare w uuid := tests.complete_user('41791000541', 'female');
        m uuid := tests.complete_user('41791000542', 'male');
        mid uuid := tests.make_match(w, m);
        old text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
        fresh text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  insert into public.messages (match_id, sender_id, type, audio_path, duration_s, created_at)
    select mid, w, 'voice', mid || '/' || w || '/' || gen_random_uuid() || '.m4a', 5, clock_timestamp() - make_interval(mins => 2 + i % 7)
      from generate_series(1, 10) i;
  perform tests.expect_eq(public.voice_can_send(w, mid), 'too_many_messages', '10 in 10 Minuten');
  perform tests.expect_eq(public.voice_can_send(m, mid), null::text, 'Gegenüber nicht betroffen');
  update public.messages set created_at = clock_timestamp() - interval '2 hours' where sender_id = w;
  perform tests.expect_eq(public.voice_can_send(w, mid), null::text, 'später wieder erlaubt');
  insert into public.messages (match_id, sender_id, type, audio_path, duration_s, created_at)
    select mid, w, 'voice', mid || '/' || w || '/' || gen_random_uuid() || '.m4a', 5, clock_timestamp() - interval '3 hours'
      from generate_series(1, 90) i;
  perform tests.expect_eq(public.voice_can_send(w, mid), 'daily_limit', '100 pro Tag');

  insert into storage.objects (bucket_id, name, created_at) values ('voice', old, now() - interval '2 hours');
  insert into storage.objects (bucket_id, name) values ('voice', fresh);
  perform tests.expect_eq((select count(*) from public.voice_orphans(100) o where o = old), 1::bigint, 'alte Datei ohne Nachricht wird gefunden');
  perform tests.expect_eq((select count(*) from public.voice_orphans(100) o where o = fresh), 0::bigint, 'frische Datei noch nicht');
end $$;
