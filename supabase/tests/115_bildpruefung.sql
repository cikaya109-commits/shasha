-- TEST: Bildprüfung: andere sehen nur geprüfte Fotos, man selbst sieht alle eigenen
do $$
declare m uuid := tests.complete_user('41791001501', 'male');
        w uuid := tests.complete_user('41791001502', 'female');
        p_pending uuid := tests.add_photo(w, 'pending');
        p_rejected uuid := tests.add_photo(w, 'rejected');
begin
  perform tests.make_match(m, w);
  perform tests.expect_eq((select count(*) from public.photo_access(m, array[w])), 1::bigint, 'Match sieht nur das geprüfte Foto');
  perform tests.expect_eq((select count(*) from public.photo_access(m, array[w]) where photo_id in (p_pending, p_rejected)), 0::bigint, 'ungeprüft/abgelehnt unsichtbar');
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[w])), 3::bigint, 'selbst alle drei');
end $$;

-- TEST: Bildprüfung: in Vorschlägen nur, wenn das Hauptfoto geprüft ist
do $$
declare m uuid := tests.complete_user('41791001511', 'male');
        w uuid := tests.complete_user('41791001512', 'female');
begin
  perform tests.expect_eq(private.visible_pair(m, w), true, 'vorher sichtbar');
  update public.photos set moderation_status = 'pending', moderation_reason = 'review' where user_id = w and position = 0;
  perform tests.expect_eq(private.visible_pair(m, w), false, 'Hauptfoto in Prüfung → unsichtbar');
  perform tests.add_photo(w, 'approved');   -- ein zweites geprüftes Foto reicht nicht
  perform tests.expect_eq(private.visible_pair(m, w), false, 'zweites Foto ersetzt Hauptfoto nicht');
  update public.photos set moderation_status = 'approved' where user_id = w;
  perform tests.expect_eq(private.visible_pair(m, w), true, 'nach Freigabe wieder sichtbar');
end $$;

-- TEST: Bildprüfung: Hauptfoto nur mit Gesicht und nicht abgelehnt
do $$
declare w uuid := tests.complete_user('41791001521', 'female');
        p0 uuid := (select id from public.photos where user_id = w and position = 0);
        p_noface uuid := tests.add_photo(w, 'approved');
        p_rej uuid := tests.add_photo(w, 'rejected');
        p_ok uuid := tests.add_photo(w, 'approved');
begin
  update public.photos set has_face = false where id = p_noface;
  update public.photos set has_face = true where id = p_ok;
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.set_photo_order(array[%L, %L, %L, %L]::uuid[])', p_noface, p0, p_rej, p_ok),
    'main_photo_needs_face', 'ohne Gesicht nicht als Hauptfoto');
  perform tests.expect_error(format('select public.set_photo_order(array[%L, %L, %L, %L]::uuid[])', p_rej, p0, p_noface, p_ok),
    'main_photo_rejected', 'abgelehnt nicht als Hauptfoto');
  perform public.set_photo_order(array[p_ok, p0, p_noface, p_rej]);
  execute 'reset role';
  perform tests.expect_eq((select position from public.photos where id = p_ok), 0::smallint, 'Foto mit Gesicht ist Hauptfoto');
end $$;

-- TEST: Bildprüfung: App kann Prüfergebnis nicht selbst setzen
do $$
declare w uuid := tests.complete_user('41791001531', 'female');
        p uuid := tests.add_photo(w, 'pending');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format($q$update public.photos set moderation_status = 'approved', has_face = true where id = %L$q$, p),
    'permission denied', 'kein Selbst-Freigeben');
  perform tests.expect_eq((select moderation_reason is null and check_attempts = 0 from public.photos where id = p), true, 'eigene Prüfspalten lesbar');
  execute 'reset role';
end $$;

-- TEST: Bildprüfung: Server darf Prüfergebnis nachtragen, aber Pfade/Besitzer nicht ändern
do $$
declare w uuid := tests.complete_user('41791001541', 'female');
        p uuid := tests.add_photo(w, 'pending');
begin
  execute 'set local role service_role';
  update public.photos set moderation_status = 'approved', moderation_reason = null, has_face = true,
         moderation_checked_at = now(), check_attempts = 1 where id = p;
  perform tests.expect_error(format($q$update public.photos set path_full = 'x' where id = %L$q$, p), 'permission denied', 'Pfad unveränderlich');
  perform tests.expect_error(format($q$update public.photos set user_id = gen_random_uuid() where id = %L$q$, p), 'permission denied', 'Besitzer unveränderlich');
  execute 'reset role';
  perform tests.expect_eq((select moderation_status::text from public.photos where id = p), 'approved', 'Ergebnis gespeichert');
end $$;
