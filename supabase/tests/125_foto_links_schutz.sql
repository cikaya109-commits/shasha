-- TEST: Foto-Links: Zähler erlaubt bis zur Grenze, dann nicht mehr; getrennt pro Person, Aktion und Fenster
do $$
declare a uuid := tests.complete_user('41791001701', 'female');
        b uuid := tests.complete_user('41791001702', 'male');
begin
  execute 'set local role service_role';
  for i in 1..3 loop
    perform tests.expect_eq(public.rate_limit_hit(a, 'photo_links', 3, 60), true, 'Aufruf ' || i || ' erlaubt');
  end loop;
  perform tests.expect_eq(public.rate_limit_hit(a, 'photo_links', 3, 60), false, '4. Aufruf gesperrt');
  perform tests.expect_eq(public.rate_limit_hit(a, 'photo_links', 3, 60), false, 'bleibt gesperrt');
  perform tests.expect_eq(public.rate_limit_hit(b, 'photo_links', 3, 60), true, 'andere Person unabhängig');
  perform tests.expect_eq(public.rate_limit_hit(a, 'photo_links', 100, 86400), true, 'Tagesfenster eigener Zähler');
  perform tests.expect_eq(public.rate_limit_hit(a, 'other', 3, 60), true, 'andere Aktion unabhängig');
  perform tests.expect_eq(public.rate_limit_hit(null, 'photo_links', 3, 60), false, 'ohne Person nie');
  execute 'reset role';
  perform tests.expect_eq((select hits from private.rate_limits where user_id = a and action = 'photo_links:60'), 3, 'zählt nicht über die Grenze');
end $$;

-- TEST: Foto-Links: App kann den Zähler weder aufrufen noch lesen
do $$
declare a uuid := tests.complete_user('41791001711', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_error(format($q$select public.rate_limit_hit(%L, 'photo_links', 1000, 60)$q$, a), 'permission denied', 'nicht aufrufbar');
  perform tests.expect_error('select * from private.rate_limits', 'permission denied', 'nicht lesbar');
  execute 'reset role';
end $$;
