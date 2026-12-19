-- TEST: Zurückholen: erst nach 14 Tagen, höchstens 1 pro 30 Tage, nicht nach 90 Tagen, Schalter, Pause, ohne Namen
do $$
declare w  uuid := tests.complete_user('41791004801', 'female');
        m1 uuid := tests.complete_user('41791004802', 'male');
        v_before bigint;
begin
  insert into public.push_tokens (user_id, token, platform, language) values (w, 'ExponentPushToken[comebackcomeback01]', 'ios', 'de');
  perform tests.as_user(w);
  perform public.note_app_open();
  perform tests.expect_error('select private.comeback_tick()', 'permission denied', 'App löst nichts aus');
  update public.profiles set comeback_reminder = false where id = w;
  update public.profiles set comeback_reminder = true where id = w;
  perform tests.as_admin();

  -- gerade da / 13 Tage → nichts
  perform tests.expect_eq(private.comeback_for(w), false, 'gerade da: nein');
  update private.app_last_open set at = now() - interval '13 days' where user_id = w;
  perform tests.expect_eq(private.comeback_for(w), false, '13 Tage: nein');

  -- 15 Tage → eine Mitteilung ohne Namen, dann 30 Tage Ruhe
  update private.app_last_open set at = now() - interval '15 days' where user_id = w;
  v_before := (select count(*) from net.http_request_queue);
  perform tests.expect_eq(private.comeback_for(w), true, '15 Tage: ja');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'comeback', 'Art comeback');
  perform tests.expect_eq(tests.last_push_body() ? 'name', false, 'kein Name');
  perform tests.expect_eq((tests.last_push_body() -> 'match') = 'null'::jsonb, true, 'kein Gespräch');
  perform tests.expect_eq(private.comeback_for(w), false, 'nicht nochmal');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 1::bigint, 'genau eine');
  update private.push_outbox set created_at = now() - interval '29 days' where recipient_id = w and kind = 'comeback';
  update private.app_last_open set at = now() - interval '44 days' where user_id = w;
  perform tests.expect_eq(private.comeback_for(w), false, 'nach 29 Tagen: noch nicht');
  update private.push_outbox set created_at = now() - interval '31 days' where recipient_id = w and kind = 'comeback';
  perform tests.expect_eq(private.comeback_for(w), true, 'nach 31 Tagen: wieder');

  -- nach 90 Tagen ohne Besuch: nie mehr
  delete from private.push_outbox where recipient_id = w and kind = 'comeback';
  update private.app_last_open set at = now() - interval '91 days' where user_id = w;
  perform tests.expect_eq(private.comeback_for(w), false, '91 Tage: nein');

  -- Schalter, Pause, Mitteilungen aus
  update private.app_last_open set at = now() - interval '20 days' where user_id = w;
  update public.profiles set comeback_reminder = false where id = w;
  perform tests.expect_eq(private.comeback_for(w), false, 'Schalter aus');
  update public.profiles set comeback_reminder = true, is_paused = true where id = w;
  perform tests.expect_eq(private.comeback_for(w), false, 'Pause: nein');
  update public.profiles set is_paused = false, push_enabled = false where id = w;
  perform tests.expect_eq(private.comeback_for(w), false, 'Mitteilungen aus: nein');
  update public.profiles set push_enabled = true where id = w;

  -- keine offenen Vorschläge → nichts
  update public.profiles set account_status = 'banned' where id = m1;
  delete from public.daily_suggestions where user_id = w;
  perform tests.expect_eq(private.comeback_for(w), false, 'keine Vorschläge: nein');
  update public.profiles set account_status = 'active' where id = m1;

  -- Notschalter
  update public.app_config set value = 'false'::jsonb where key = 'comeback_enabled';
  perform tests.expect_eq(private.comeback_tick(), 0, 'Notschalter');
  update public.app_config set value = 'true'::jsonb where key = 'comeback_enabled';
end $$;
