-- TEST: Rückgängig: nur Gold, holt nur den zuletzt übersprungenen Vorschlag von heute zurück, Interesse bleibt
do $$
declare w  uuid := tests.complete_user('41791003101', 'female');
        m1 uuid := tests.complete_user('41791003102', 'male');
        m2 uuid := tests.complete_user('41791003103', 'male');
        s  uuid[];
        r  uuid;
begin
  s := tests.suggested(w);
  perform tests.expect_eq(m1 = any(s) and m2 = any(s), true, 'beide Männer vorgeschlagen');

  -- ohne Gold: nicht erlaubt
  perform tests.as_user(w);
  perform public.skip_profile(m1);
  perform tests.expect_error('select public.undo_last_skip()', 'gold_required', 'ohne Gold: nein');

  -- mit Gold: m1 kommt zurück
  perform tests.as_admin();
  perform public.apply_subscription(w, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  perform tests.as_user(w);
  r := public.undo_last_skip();
  perform tests.expect_eq(r, m1, 'Gold: letzter übersprungener zurück');
  perform tests.expect_eq((select my_action from public.get_daily_suggestions() where id = m1) is null, true, 'Karte wieder offen');
  perform tests.expect_error('select public.undo_last_skip()', 'nothing_to_undo', 'nichts mehr zurückzuholen');

  -- Interesse wird nie zurückgenommen
  perform public.express_interest(m2);
  perform tests.expect_error('select public.undo_last_skip()', 'nothing_to_undo', 'nach Interesse: nichts');
  perform tests.expect_eq((select action from public.likes where from_id = w and to_id = m2), 'interest'::public.like_action, 'Interesse bleibt');

  -- Blockiert inzwischen: nicht zurückholen
  perform public.skip_profile(m1);
  perform tests.as_admin();
  insert into public.blocks (blocker_id, blocked_id) values (m1, w);
  perform tests.as_user(w);
  perform tests.expect_error('select public.undo_last_skip()', 'nothing_to_undo', 'blockiert: nein');

  perform tests.as_anon();
  perform tests.expect_error('select public.undo_last_skip()', 'permission denied', 'ohne Anmeldung: nein');
  execute 'reset role';
end $$;
