-- TEST: Gold: Markt aus der Handyvorwahl, nicht änderbar
do $$
declare ch uuid := tests.complete_user('41791001901', 'female');
        ae uuid := tests.complete_user('971501234567', 'female');
        de uuid := tests.complete_user('491511234567', 'female');
        uk uuid := tests.complete_user('447700900123', 'male');
        us uuid := tests.complete_user('12025550123', 'male');
        pk uuid := tests.complete_user('923001234567', 'male');
begin
  perform tests.expect_eq((select market from public.profiles where id = ch), 'CH', 'Schweiz');
  perform tests.expect_eq((select market from public.profiles where id = ae), 'GCC', 'Emirate');
  perform tests.expect_eq((select market from public.profiles where id = de), 'EU', 'Deutschland');
  perform tests.expect_eq((select market from public.profiles where id = uk), 'UK', 'Grossbritannien');
  perform tests.expect_eq((select market from public.profiles where id = us), 'NA', 'USA');
  perform tests.expect_eq((select market from public.profiles where id = pk), 'OTHER', 'Pakistan');
  perform tests.as_user(de);
  perform tests.expect_error(format('update public.profiles set market = %L where id = %L', 'CH', de), 'permission denied', 'Markt nicht änderbar');
  perform tests.expect_error(format('update public.profiles set is_gold = true where id = %L', de), 'permission denied', 'Gold nicht änderbar');
  perform tests.expect_error(format('update public.profiles set is_ghost = true where id = %L', de), 'permission denied', 'Ghost nur über set_ghost');
end $$;

-- TEST: Ghost: Frauen in Schweiz/GCC gratis, sonst nur mit Gold; Männer nur mit Gold
do $$
declare ch uuid := tests.complete_user('41791001911', 'female');
        de uuid := tests.complete_user('491511234511', 'female');
        mch uuid := tests.complete_user('41791001912', 'male');
        r record;
begin
  perform tests.as_user(ch);
  perform tests.expect_eq(public.set_ghost(true), true, 'Frau Schweiz: Ghost gratis');
  select * into r from public.get_plan();
  perform tests.expect_eq(r.is_ghost, true, 'Ghost an');
  perform tests.expect_eq(r.ghost_free, true, 'als gratis markiert');
  perform tests.expect_eq(public.set_ghost(false), false, 'wieder aus');

  perform tests.as_user(de);
  perform tests.expect_error('select public.set_ghost(true)', 'ghost_not_allowed', 'Frau EU: nur mit Gold (Gleichbehandlung)');
  perform tests.as_user(mch);
  perform tests.expect_error('select public.set_ghost(true)', 'ghost_not_allowed', 'Mann Schweiz: nur mit Gold');
  perform tests.expect_eq((select ghost_allowed from public.get_plan()), false, 'Plan zeigt: nicht erlaubt');

  -- mit Gold erlaubt
  execute 'reset role';
  perform public.apply_subscription(mch, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  perform tests.as_user(mch);
  perform tests.expect_eq(public.set_ghost(true), true, 'Mann mit Gold: Ghost');

  -- Gold läuft ab → Ghost aus; bei der Schweizerin bleibt er
  execute 'reset role';
  perform public.apply_subscription(ch, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  perform tests.as_user(ch);
  perform public.set_ghost(true);
  execute 'reset role';
  update public.subscriptions set expires_at = now() - interval '1 hour', status = 'expired' where user_id in (mch, ch);
  perform private.gold_expire_tick();
  perform tests.expect_eq((select is_gold from public.profiles where id = mch), false, 'Gold abgelaufen');
  perform tests.expect_eq((select is_ghost from public.profiles where id = mch), false, 'Ghost automatisch aus');
  perform tests.expect_eq((select is_ghost from public.profiles where id = ch), true, 'Schweizerin behält Ghost');
end $$;

-- TEST: Gold: nur der Server setzt das Abo; Testphase, Kündigung bis Ablauf, Ablauf; Abo nur selbst lesbar
do $$
declare w uuid := tests.complete_user('491511234521', 'female');
        x uuid := tests.complete_user('491511234522', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.apply_subscription(%L, %L, %L, %L, now() + interval ''1 day'', true)', w, 'gold_1m', 'app_store', 'active'), 'permission denied', 'App kann Gold nicht setzen');
  perform tests.expect_error(format('select public.clear_subscription(%L)', w), 'permission denied', 'App kann Abo nicht löschen');
  perform tests.expect_error(format('insert into public.subscriptions (user_id, product, store, status) values (%L, %L, %L, %L)', w, 'x', 'test', 'active'), 'permission denied', 'kein direktes Schreiben');
  perform tests.expect_error('select private.gold_expire_tick()', 'permission denied', 'Ablauf-Prüfung nur Server');
  execute 'reset role';

  perform tests.expect_eq(public.apply_subscription(w, 'gold_1m', 'app_store', 'trial', now() + interval '7 days', true), true, 'Testphase = Gold');
  perform tests.expect_eq(public.apply_subscription(w, 'gold_1m', 'app_store', 'cancelled', now() + interval '5 days', false), true, 'gekündigt: Gold bis Ablauf');
  perform tests.expect_eq(public.apply_subscription(w, 'gold_1m', 'app_store', 'grace', now() + interval '3 days', true), true, 'Zahlungsproblem: Kulanzzeit');
  perform tests.expect_eq(public.apply_subscription(w, 'gold_1m', 'app_store', 'expired', now() - interval '1 day', false), false, 'abgelaufen: kein Gold');
  perform tests.expect_eq((select is_gold from public.profiles where id = w), false, 'Profil ohne Gold');
  perform public.apply_subscription(w, 'gold_12m', 'play_store', 'active', now() + interval '1 year', true);
  perform tests.expect_eq((select is_gold from public.profiles where id = w), true, 'Profil mit Gold');
  perform public.clear_subscription(w);
  perform tests.expect_eq((select is_gold from public.profiles where id = w), false, 'Abo weg: kein Gold');
  perform tests.expect_error(format('select public.apply_subscription(%L, %L, %L, %L, null, true)', gen_random_uuid(), 'gold_1m', 'app_store', 'active'), 'unknown_user', 'unbekannte Person');

  -- Abo nur für sich selbst lesbar
  perform public.apply_subscription(w, 'gold_3m', 'app_store', 'active', now() + interval '90 days', true);
  perform tests.as_user(w);
  perform tests.expect_eq((select product from public.subscriptions), 'gold_3m', 'eigenes Abo lesbar');
  perform tests.expect_eq((select gold_until > now() from public.get_plan()), true, 'Plan zeigt Ablaufdatum');
  perform tests.as_user(x);
  perform tests.expect_eq((select count(*) from public.subscriptions), 0::bigint, 'fremdes Abo unsichtbar');
end $$;
