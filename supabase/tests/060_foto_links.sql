-- TEST: Foto-Links: selbst scharf und unscharf, auch abgelehnte eigene Fotos
do $$
declare w uuid := tests.complete_user('41791000201', 'female');
        r record;
begin
  perform tests.add_photo(w, 'rejected');
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[w])), 2::bigint, '2 eigene Fotos');
  select * into r from public.photo_access(w, array[w]) limit 1;
  perform tests.expect_eq(r.full_path is not null and r.blur_path is not null, true, 'beide Versionen');
  execute 'reset role';
end $$;

-- TEST: Foto-Links: heutiger Vorschlag nur unscharf, Fremde gar nichts
do $$
declare w uuid := tests.complete_user('41791000211', 'female');
        m uuid := tests.complete_user('41791000212', 'male');
        x uuid := tests.complete_user('41791000213', 'male');
        r record;
begin
  update public.app_config set value = '1' where key = 'daily_free';
  update public.profiles set is_paused = true where id = x;
  perform tests.suggested(w);                              -- m ist heute vorgeschlagen
  update public.profiles set is_paused = false where id = x;
  execute 'set local role service_role';
  select * into r from public.photo_access(w, array[m]);
  perform tests.expect_eq(r.full_path, null::text, 'keine scharfe Version');
  perform tests.expect_eq(r.blur_path is not null, true, 'unscharfe Version');
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[x])), 0::bigint, 'nicht vorgeschlagen → nichts');
  perform tests.expect_eq((select count(*) from public.photo_access(m, array[w])), 0::bigint, 'umgekehrt ohne Vorschlag → nichts');
  execute 'reset role';
end $$;

-- TEST: Foto-Links: Unschärfe abgeschaltet → Vorschlag sieht scharf; abgelehnte Fotos nie
do $$
declare w uuid := tests.complete_user('41791000221', 'female');
        m uuid := tests.complete_user('41791000222', 'male');
        r record;
begin
  perform tests.add_photo(m, 'rejected');
  update public.profiles set show_photos_unblurred = true where id = m;
  perform tests.suggested(w);
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[m])), 1::bigint, 'nur das nicht abgelehnte Foto');
  select * into r from public.photo_access(w, array[m]);
  perform tests.expect_eq(r.full_path is not null and r.blur_path is null, true, 'nur scharf');
  execute 'reset role';
end $$;

-- TEST: Foto-Links: nach Match scharf; nach Blockieren oder Ende nichts mehr
do $$
declare w uuid := tests.complete_user('41791000231', 'female');
        m uuid := tests.complete_user('41791000232', 'male');
        r record;
begin
  insert into public.matches (user_a, user_b) values (least(w, m), greatest(w, m));
  execute 'set local role service_role';
  select * into r from public.photo_access(w, array[m]);
  perform tests.expect_eq(r.full_path is not null and r.blur_path is null, true, 'Match: scharf');
  select * into r from public.photo_access(m, array[w]);
  perform tests.expect_eq(r.full_path is not null, true, 'Match: auch umgekehrt');
  execute 'reset role';
  insert into public.blocks (blocker_id, blocked_id) values (m, w);
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[m])), 0::bigint, 'blockiert → nichts');
  execute 'reset role';
  delete from public.blocks;
  update public.matches set status = 'ended';
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[m])), 0::bigint, 'beendet → nichts');
  execute 'reset role';
end $$;

-- TEST: Foto-Links: Vorschlag, der inzwischen pausiert hat oder gesperrte Betrachter → nichts
do $$
declare w uuid := tests.complete_user('41791000241', 'female');
        m uuid := tests.complete_user('41791000242', 'male');
begin
  perform tests.suggested(w);
  update public.profiles set is_paused = true where id = m;
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[m])), 0::bigint, 'pausiert → nichts');
  execute 'reset role';
  update public.profiles set is_paused = false where id = m;
  update public.profiles set account_status = 'banned' where id = w;
  execute 'set local role service_role';
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[m, w])), 0::bigint, 'gesperrt → nichts, auch eigene');
  execute 'reset role';
end $$;

-- TEST: Foto-Links: die App selbst darf die Freigabe nicht aufrufen
do $$
declare w uuid := tests.complete_user('41791000251', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select * from public.photo_access(%L, array[%L]::uuid[])', w, w), 'permission denied', 'App');
  perform tests.as_anon();
  perform tests.expect_error(format('select * from public.photo_access(%L, array[%L]::uuid[])', w, w), 'permission denied', 'Besucher');
end $$;
