-- TEST: Gesperrte Vorschläge: gratis 10 (5 offen) bzw. 5 ausserhalb (3 offen), Gold alles offen
do $$
declare w   uuid := tests.complete_user('41791003999', 'female');
        ch  uuid[] := '{}';
        de  uuid[] := '{}';
        lk  uuid[];
        op  uuid[];
        i   integer;
begin
  for i in 1..11 loop
    ch := ch || tests.complete_user('4179100' || (3000 + i)::text, 'male', date '1994-04-04', 'CH');
  end loop;
  for i in 1..6 loop
    de := de || tests.complete_user('4179100' || (3100 + i)::text, 'male', date '1994-04-04', 'DE');
  end loop;

  perform tests.as_user(w);
  perform public.set_discovery_filters('{"countries": ["CH"]}');

  -- Filter-Stapel: 10 Karten, 5 offen, 5 gesperrt
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions()), 10::bigint, 'gratis: 10 pro Tag');
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions() where not locked), 5::bigint, 'gratis: 5 offen');
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions() where locked), 5::bigint, 'gratis: 5 gesperrt');
  perform tests.expect_eq((select bool_and(id is null and first_name is null and age is null and about is null and my_action is null)
                             from public.get_daily_suggestions() where locked), true, 'gesperrt: keine Profildaten');
  perform tests.expect_eq((select bool_and(id is not null and first_name is not null)
                             from public.get_daily_suggestions() where not locked), true, 'offen: Profildaten da');
  perform tests.expect_eq((select max(rank) from public.get_daily_suggestions() where not locked)
                          < (select min(rank) from public.get_daily_suggestions() where locked), true, 'die ersten 5 sind offen');

  -- welche sind gesperrt? (Admin-Sicht)
  perform tests.as_admin();
  select array_agg(suggested_id) into lk from public.daily_suggestions ds
   where ds.user_id = w and ds.stack = 'filter' and private.suggestion_locked(w, ds.suggested_id);
  select array_agg(suggested_id) into op from public.daily_suggestions ds
   where ds.user_id = w and ds.stack = 'filter' and not private.suggestion_locked(w, ds.suggested_id);
  perform tests.expect_eq(cardinality(lk), 5, 'Admin-Sicht: 5 gesperrt');

  -- keine Fotos für gesperrte, Fotos (unscharf) für offene
  perform tests.expect_eq((select count(*) from public.photo_access(w, lk)), 0::bigint, 'gesperrt: keine Foto-Links');
  perform tests.expect_eq((select count(*) from public.photo_access(w, op)) > 0, true, 'offen: Foto-Links');
  perform tests.expect_eq((select bool_and(full_path is null) from public.photo_access(w, op)), true, 'offen: nur unscharf');

  -- Interesse / Überspringen bei gesperrten geht nicht
  perform tests.as_user(w);
  perform tests.expect_error(format('select * from public.express_interest(%L)', lk[1]), 'not_available', 'gesperrt: kein Interesse');
  perform tests.expect_error(format('select public.skip_profile(%L)', lk[1]), 'not_available', 'gesperrt: kein Überspringen');
  perform public.skip_profile(op[1]);   -- offen geht

  -- Ausserhalb: 5 Karten, 3 offen
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions()), 5::bigint, 'ausserhalb gratis: 5 pro Tag');
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions() where not locked), 3::bigint, 'ausserhalb gratis: 3 offen');

  -- Gold: alles offen, mehr Karten
  perform tests.as_admin();
  update public.profiles set is_gold = true where id = w;
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions() where locked), 0::bigint, 'Gold: nichts gesperrt');
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions()) >= 11, true, 'Gold: mehr als 10');
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions() where locked), 0::bigint, 'Gold ausserhalb: nichts gesperrt');
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions()) >= 6, true, 'Gold ausserhalb: mehr als 5');
  perform public.skip_profile(lk[1]);   -- früher gesperrt, jetzt offen
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.photo_access(w, lk)) > 0, true, 'Gold: Foto-Links (unscharf)');
  perform tests.expect_eq((select bool_and(full_path is null) from public.photo_access(w, lk)), true, 'Gold: Fotos trotzdem unscharf');

  -- interne Funktion nicht aufrufbar
  perform tests.as_user(w);
  perform tests.expect_error(format('select private.suggestion_locked(%L, %L)', w, lk[1]), 'permission denied', 'interne Funktion gesperrt');
  perform tests.as_admin();
end $$;
