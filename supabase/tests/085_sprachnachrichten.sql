-- TEST: Sprachnachricht: hochladen in eigenen Ordner, senden, beide können abspielen, Fremde nicht
do $$
declare w uuid := tests.complete_user('41791000501', 'female');
        m uuid := tests.complete_user('41791000502', 'male');
        x uuid := tests.complete_user('41791000503', 'male');
        mid uuid := tests.make_match(w, m);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
        r public.messages;
begin
  perform tests.as_user(w);
  insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', p, w, w::text);
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice'), 0::bigint, 'vor dem Senden nicht abspielbar');
  select * into r from public.send_voice_message(mid, p, 12);
  perform tests.expect_eq(r.type::text, 'voice', 'als Sprachnachricht gespeichert');
  perform tests.expect_eq(r.duration_s, 12::smallint, 'Dauer');
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice' and name = p), 1::bigint, 'Absenderin kann abspielen');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice' and name = p), 1::bigint, 'Gegenüber kann abspielen');
  perform tests.expect_eq((select last_message_type::text from public.get_matches() where match_id = mid), 'voice', 'in der Liste als Sprachnachricht');
  perform tests.as_user(x);
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice'), 0::bigint, 'Fremder sieht keine Datei');
  execute 'reset role';
end $$;

-- TEST: Sprachnachricht: kein Hochladen in fremde Ordner oder fremde Matches, kein Austauschen
do $$
declare w uuid := tests.complete_user('41791000511', 'female');
        m uuid := tests.complete_user('41791000512', 'male');
        x uuid := tests.complete_user('41791000513', 'male');
        mid uuid := tests.make_match(w, m);
        mine text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  perform tests.as_user(x);
  perform tests.expect_error(format($q$insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', %L, %L, %L)$q$,
    mid || '/' || x || '/' || gen_random_uuid() || '.m4a', x, x), 'row-level security', 'Fremder in fremden Match');
  perform tests.as_user(w);
  perform tests.expect_error(format($q$insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', %L, %L, %L)$q$,
    mid || '/' || m || '/' || gen_random_uuid() || '.m4a', w, w), 'row-level security', 'in den Ordner des Gegenübers');
  perform tests.expect_error(format($q$insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', %L, %L, %L)$q$,
    mid || '/' || w || '/../x.m4a', w, w), 'row-level security', 'falscher Dateiname');
  insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', mine, w, w::text);
  perform public.send_voice_message(mid, mine, 5);
  -- Ändern und Löschen: ohne Regel trifft es keine Zeile (oder wird abgewiesen)
  begin
    update storage.objects set metadata = '{"x": 1}'::jsonb where bucket_id = 'voice' and name = mine;
    delete from storage.objects where bucket_id = 'voice' and name = mine;
  exception when others then null;
  end;
  execute 'reset role';
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice' and name = mine and metadata is null), 1::bigint, 'Datei unverändert da');
end $$;

-- TEST: Sprachnachricht: Senden prüft Pfad, Datei, Dauer und Match
do $$
declare w uuid := tests.complete_user('41791000521', 'female');
        m uuid := tests.complete_user('41791000522', 'male');
        m2 uuid := tests.complete_user('41791000523', 'male');
        mid uuid := tests.make_match(w, m);
        other uuid := tests.make_match(w, m2);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.send_voice_message(%L, %L, 10)', mid, mid || '/' || w || '/' || gen_random_uuid() || '.m4a'), 'invalid_audio', 'Datei fehlt');
  insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', p, w, w::text);
  perform tests.expect_error(format('select public.send_voice_message(%L, %L, 61)', mid, p), 'invalid_duration', '61 Sekunden');
  perform tests.expect_error(format('select public.send_voice_message(%L, %L, 0)', mid, p), 'invalid_duration', '0 Sekunden');
  perform tests.expect_error(format('select public.send_voice_message(%L, %L, 10)', other, p), 'invalid_audio', 'Datei aus anderem Match');
  perform public.send_voice_message(mid, p, 60);
  perform tests.expect_error(format('select public.send_voice_message(%L, %L, 10)', mid, p), 'invalid_audio', 'Datei zweimal senden');
  perform tests.as_user(m);
  perform tests.expect_error(format('select public.send_voice_message(%L, %L, 10)', mid, p), 'invalid_audio', 'fremde Datei als eigene senden');
  execute 'reset role';
end $$;

-- TEST: Sprachnachricht: nach Blockieren nicht mehr abspielbar
do $$
declare w uuid := tests.complete_user('41791000531', 'female');
        m uuid := tests.complete_user('41791000532', 'male');
        mid uuid := tests.make_match(w, m);
        p text := mid || '/' || w || '/' || gen_random_uuid() || '.m4a';
begin
  perform tests.as_user(w);
  insert into storage.objects (bucket_id, name, owner, owner_id) values ('voice', p, w, w::text);
  perform public.send_voice_message(mid, p, 8);
  perform public.block_user(m);
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'voice'), 0::bigint, 'blockiert → nicht abspielbar');
  execute 'reset role';
end $$;
