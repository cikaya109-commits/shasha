-- TEST: Tägliche Erinnerung: nur um 19 Uhr Ortszeit, nur wenn heute noch nicht da, offene Vorschläge, Schalter, max. 1 pro Tag
do $$
declare w  uuid := tests.complete_user('41791004001', 'female');
        m1 uuid := tests.complete_user('41791004002', 'male');
        m2 uuid := tests.complete_user('41791004003', 'male');
        q  uuid := tests.complete_user('41791004004', 'female');
        v_hour int;
        v_before bigint;
begin
  insert into public.push_tokens (user_id, token, platform, language) values
    (w, 'ExponentPushToken[dailydailydaily0001]', 'ios', 'de'),
    (q, 'ExponentPushToken[dailydailydaily0002]', 'ios', 'de');

  -- App merkt sich das Öffnen; Einstellung darf die App ändern, die Tabelle nicht lesen
  perform tests.as_user(w);
  perform public.note_app_open();
  perform tests.expect_error('select * from private.app_last_open', 'permission denied', 'Tabelle direkt: nein');
  perform tests.expect_error('select private.daily_reminder_tick()', 'permission denied', 'App löst nichts aus');
  update public.profiles set daily_reminder = false where id = w;
  update public.profiles set daily_reminder = true where id = w;
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from private.app_last_open where user_id = w), 1::bigint, 'Öffnen gemerkt');

  -- heute schon in der App → keine Erinnerung
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'heute schon da: nein');

  -- gestern zuletzt da → Erinnerung (ohne Namen, ohne Gespräch)
  update private.app_last_open set at = now() - interval '1 day' where user_id = w;
  v_before := (select count(*) from net.http_request_queue);
  perform tests.expect_eq(private.daily_reminder_for(w), true, 'gestern da: Erinnerung');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'daily', 'Art daily');
  perform tests.expect_eq(tests.last_push_body() ? 'name', false, 'kein Name');
  perform tests.expect_eq((tests.last_push_body() -> 'match') = 'null'::jsonb, true, 'kein Gespräch');
  perform tests.expect_eq((select count(*) from public.daily_suggestions where user_id = w and day = private.local_day(w)) > 0, true, 'Vorschläge bereitgestellt');
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'nur einmal pro Tag');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 1::bigint, 'genau eine verschickt');

  -- 15 Tage weg → keine Erinnerungen mehr
  delete from private.push_outbox where recipient_id = w and kind = 'daily';
  update private.app_last_open set at = now() - interval '15 days' where user_id = w;
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'länger als 14 Tage weg: nein');
  update private.app_last_open set at = now() - interval '2 days' where user_id = w;

  -- Schalter aus / Benachrichtigungen aus / pausiert → nein
  update public.profiles set daily_reminder = false where id = w;
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'Erinnerung aus');
  update public.profiles set daily_reminder = true, push_enabled = false where id = w;
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'Benachrichtigungen aus');
  update public.profiles set push_enabled = true, is_paused = true where id = w;
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'pausiert');
  update public.profiles set is_paused = false where id = w;

  -- keine offenen Vorschläge (alle bewertet) → nein
  perform tests.as_user(w);
  perform public.skip_profile(id) from public.get_daily_suggestions() where not locked;
  perform tests.as_admin();
  perform tests.expect_eq(private.daily_reminder_for(w), false, 'nichts Offenes: nein');

  -- Stündliche Prüfung: nur wenn es bei der Person gerade die eingestellte Stunde ist
  insert into private.app_last_open (user_id, at) values (q, now() - interval '1 day');
  update public.profiles set timezone = 'Europe/Zurich' where id = q;
  v_hour := extract(hour from now() at time zone 'Europe/Zurich')::int;
  update public.app_config set value = to_jsonb(((v_hour + 1) % 24)::text) where key = 'daily_reminder_hour';
  perform private.daily_reminder_tick();
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = q and kind = 'daily'), 0::bigint, 'andere Stunde: nichts');
  update public.app_config set value = to_jsonb(v_hour::text) where key = 'daily_reminder_hour';
  update public.app_config set value = 'false' where key = 'daily_reminder_enabled';
  perform private.daily_reminder_tick();
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = q and kind = 'daily'), 0::bigint, 'Notschalter: nichts');
  update public.app_config set value = 'true' where key = 'daily_reminder_enabled';
  perform private.daily_reminder_tick();
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = q and kind = 'daily'), 1::bigint, '19 Uhr: Erinnerung');

  perform tests.as_anon();
  perform tests.expect_error('select public.note_app_open()', 'permission denied', 'Besucher: nein');
  perform tests.as_admin();
  execute 'reset role';
end $$;
