-- TEST: Entdecken: Zähler (aktiv / im Filter) und zweiter Stapel «Ausserhalb meines Filters»
do $$
declare w  uuid := tests.complete_user('41791001981', 'female');
        m1 uuid := tests.complete_user('41791001982', 'male', date '1995-05-05', 'CH');
        m2 uuid := tests.complete_user('41791001983', 'male', date '1995-05-05', 'DE');
        m3 uuid := tests.complete_user('41791001984', 'male', date '1995-05-05', 'FR');
        m4 uuid := tests.complete_user('41791001985', 'male', date '1995-05-05', 'AT');
        m5 uuid := tests.complete_user('41791001986', 'male', date '1995-05-05', 'IT');
        w2 uuid := tests.complete_user('41791001987', 'female');
        r  record;
        ids uuid[];
        all_m uuid[];
begin
  all_m := array[m1, m2, m3, m4, m5];
  -- andere Testpersonen aus früheren Tests stören nicht: wir zählen nur unsere eigenen
  perform tests.as_user(w);

  -- ohne Filter: alle passen, Aussen-Stapel leer
  select * into r from public.get_discover_counts();
  perform tests.expect_eq(r.active >= 5 and r.active = r.in_filter, true, 'ohne Filter: alle im Filter');
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions()), 0::bigint, 'ohne Filter: Aussen-Stapel leer');

  -- Filter nur Schweiz
  perform public.set_discovery_filters('{"countries": ["CH"]}');
  select * into r from public.get_discover_counts();
  perform tests.expect_eq(r.active - r.in_filter >= 4, true, 'Zähler: mindestens 4 ausserhalb');

  select array_agg(id) into ids from public.get_daily_suggestions();
  perform tests.expect_eq(m1 = any(ids) and not (ids && array[m2, m3, m4, m5]), true, 'Filter-Stapel: nur Schweiz');

  select array_agg(id) into ids from public.get_outside_suggestions() where not locked;
  perform tests.expect_eq(cardinality(ids), 3, 'Aussen-Stapel: gratis 3 offen');
  perform tests.expect_eq((select bool_and(c <> 'CH') from public.get_outside_suggestions() o, lateral (select o.country) x(c)), true, 'Aussen-Stapel: nur ausserhalb des Filters');
  perform tests.expect_eq(not (m1 = any(ids)), true, 'Aussen-Stapel ohne Personen aus dem Filter-Stapel');
  perform tests.expect_eq((select array_agg(id) from public.get_outside_suggestions() where not locked), ids, 'gleicher Tag = gleiche Auswahl');

  -- Antworten auf den Aussen-Stapel geht
  perform public.skip_profile(ids[1]);
  perform tests.expect_eq((select my_action from public.get_outside_suggestions() where id = ids[1]), 'pass'::public.like_action, 'Überspringen im Aussen-Stapel');

  -- Filterwechsel füllt den Aussen-Stapel nicht neu
  perform public.set_discovery_filters('{"countries": ["DE"]}');
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions() where not locked), 3::bigint, 'Filterwechsel: Aussen-Stapel bleibt gleich');

  -- Gold: 10 pro Tag
  perform tests.as_admin();
  perform tests.expect_eq((select (value #>> '{}')::integer from public.app_config where key = 'daily_outside_gold'), 10, 'Gold-Grenze 10');

  -- nur eingeloggt
  perform tests.as_anon();
  perform tests.expect_error('select * from public.get_discover_counts()', 'permission denied', 'Gäste: keine Zähler');
  perform tests.expect_error('select * from public.get_outside_suggestions()', 'permission denied', 'Gäste: kein Aussen-Stapel');
  perform tests.as_admin();

  -- Direktes Lesen der Tabelle bleibt gesperrt
  perform tests.as_user(w2);
  perform tests.expect_error('select * from public.daily_suggestions', 'permission denied', 'Tabelle nicht lesbar');
  perform tests.as_admin();
end $$;
