-- TEST: Fotos: man sieht nur die eigenen Einträge, Fremde und Besucher nichts
do $$
declare a uuid := tests.registered('41790000061', 'female');
        b uuid := tests.registered('41790000062', 'male');
begin
  perform tests.add_photo(a);
  perform tests.add_photo(a);
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from public.photos), 2::bigint, 'A sieht eigene 2');
  perform tests.as_user(b);
  perform tests.expect_eq((select count(*) from public.photos), 0::bigint, 'B sieht keine von A');
  perform tests.as_anon();
  perform tests.expect_error('select * from public.photos', 'permission denied', 'Besucher gesperrt');
end $$;

-- TEST: Fotoschutz in der Ablage: scharfe und unscharfe Dateien nur für die Person selbst (bis Etappe 3)
do $$
declare a uuid := tests.registered('41790000063', 'female');
        b uuid := tests.registered('41790000064', 'male');
begin
  perform tests.add_photo(a);
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'photos-full'
    and name like a::text || '/%'), 1::bigint, 'A sieht eigene scharfe Datei');
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id = 'photos-blur'
    and name like a::text || '/%'), 1::bigint, 'A sieht eigene unscharfe Datei');
  perform tests.as_user(b);
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id in ('photos-full', 'photos-blur')
    and name like a::text || '/%'), 0::bigint, 'B sieht keine Datei von A');
  perform tests.as_anon();
  perform tests.expect_eq((select count(*) from storage.objects where bucket_id in ('photos-full', 'photos-blur')), 0::bigint, 'Besucher sehen nichts');
end $$;

-- TEST: Die Ablagen sind privat (keine öffentlichen Links)
do $$
begin
  perform tests.expect_eq((select count(*) from storage.buckets where id in ('photos-full', 'photos-blur') and public = false), 2::bigint, 'beide privat');
end $$;

-- TEST: Die App kann keine Fotos direkt anlegen, ändern, löschen oder Dateien hochladen
do $$
declare a uuid := tests.registered('41790000065', 'female');
        f uuid;
begin
  f := tests.add_photo(a);
  perform tests.as_user(a);
  perform tests.expect_error(format($q$insert into public.photos (user_id, path_full, path_blur, position) values (%L, %L, %L, 1)$q$, a, a || '/x.jpg', a || '/y.jpg'), 'permission denied', 'kein direktes Anlegen');
  perform tests.expect_error(format($q$update public.photos set moderation_status = 'approved' where id = %L$q$, f), 'permission denied', 'keine Selbst-Freigabe');
  perform tests.expect_error(format('delete from public.photos where id = %L', f), 'permission denied', 'kein direktes Löschen');
  perform tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('photos-full', %L)$q$, a || '/neu.jpg'), 'row-level security|permission denied', 'kein direkter Upload');
  perform tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('photos-blur', %L)$q$, a || '/neu.jpg'), 'row-level security|permission denied', 'kein direkter Upload unscharf');
end $$;

-- TEST: Höchstens 6 Fotos pro Person
do $$
declare a uuid := tests.registered('41790000066', 'male');
begin
  for i in 1..6 loop perform tests.add_photo(a); end loop;
  perform tests.expect_error(format('select tests.add_photo(%L)', a), 'max_6_photos|position', '7. Foto');
end $$;

-- TEST: Reihenfolge ändern: nur eigene Fotos, alle genau einmal
do $$
declare a uuid := tests.registered('41790000067', 'female');
        b uuid := tests.registered('41790000068', 'male');
        a1 uuid; a2 uuid; a3 uuid; b1 uuid;
begin
  a1 := tests.add_photo(a); a2 := tests.add_photo(a); a3 := tests.add_photo(a); b1 := tests.add_photo(b);
  perform tests.as_user(a);
  perform public.set_photo_order(array[a3, a1, a2]);
  perform tests.expect_eq((select position from public.photos where id = a3), 0::smallint, 'a3 ist Hauptfoto');
  perform tests.expect_eq((select position from public.photos where id = a2), 2::smallint, 'a2 an 3. Stelle');
  perform tests.expect_error(format('select public.set_photo_order(array[%L, %L]::uuid[])', a1, a2), 'invalid_photo_order', 'eines fehlt');
  perform tests.expect_error(format('select public.set_photo_order(array[%L, %L, %L, %L]::uuid[])', a1, a2, a3, b1), 'invalid_photo_order', 'fremdes Foto');
  perform tests.expect_error(format('select public.set_photo_order(array[%L, %L, %L]::uuid[])', a1, a1, a2), 'invalid_photo_order', 'doppelt');
end $$;

-- TEST: Abgelehnte Fotos zählen nicht für ein vollständiges Profil
do $$
declare a uuid := tests.registered('41790000069', 'female');
begin
  perform tests.add_photo(a, 'rejected');
  perform tests.as_user(a);
  perform tests.expect_eq((select 'photos' = any(public.profile_missing_fields(p)) from public.profiles p where id = a), true, 'abgelehnt zählt nicht');
end $$;

-- TEST: Die Server-Rolle darf nur das Nötige: Profile lesen, Fotos verwalten, aber keine privaten Angaben
do $$
declare a uuid := tests.registered('41790000070', 'female');
begin
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.profiles where id = a), 1::bigint, 'Profil lesbar');
  insert into public.photos (user_id, path_full, path_blur, position) values (a, a || '/s.jpg', a || '/s.jpg', 0);
  update public.photos set position = 1 where user_id = a;
  perform tests.expect_error(format($q$update public.photos set moderation_status = 'approved' where user_id = %L$q$, a), 'permission denied', 'keine Freigabe');
  perform tests.expect_error(format($q$update public.profiles set is_gold = true where id = %L$q$, a), 'permission denied', 'kein Gold');
  perform tests.expect_error(format('select mahr_note from public.private_details where user_id = %L', a), 'permission denied', 'keine privaten Angaben');
  delete from public.photos where user_id = a;
  execute 'reset role';
end $$;
