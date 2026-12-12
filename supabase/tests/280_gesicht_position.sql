-- TEST: Gesichtslage: wird mit den Foto-Links geliefert, nur gültige Werte
do $$
declare a uuid := tests.complete_user('41791150001', 'female');
        b uuid := tests.complete_user('41791150002', 'male');
        m uuid := tests.make_match(a, b);
        r record;
begin
  update public.photos set face_top = 0.08, face_bottom = 0.3 where user_id = a;
  execute 'set local role service_role';
  select * into r from public.photo_access(b, array[a]) limit 1;
  perform tests.expect_eq(r.face_top, 0.08::real, 'Match sieht Oberkante');
  perform tests.expect_eq(r.face_bottom, 0.3::real, 'Match sieht Unterkante');
  execute 'reset role';
  perform tests.expect_error(format('update public.photos set face_bottom = 1.5 where user_id = %L', a), 'photos_face_bottom_check', 'Wert über 1: nein');
  perform tests.expect_error(format('update public.photos set face_top = 0.5, face_bottom = 0.2 where user_id = %L', a), 'photos_face_order', 'oben unter unten: nein');
end $$;

-- TEST: Gesichtslage: App kann sie nicht selbst ändern
do $$
declare a uuid := tests.complete_user('41791150003', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_error(format('update public.photos set face_top = 0.1, face_bottom = 0.2 where user_id = %L', a), 'permission denied', 'kein direktes Ändern');
end $$;
