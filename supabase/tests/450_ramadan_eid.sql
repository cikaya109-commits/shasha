-- TEST: Ramadan und Eid: Zeitraum aus app_config, Karte für die App, Eid-Mitteilung (erster Tag, einmal, ohne Name, Schalter), Test-Vorspiel nur für Testkonten
do $$
declare w uuid := tests.complete_user('41791004501', 'female');
        q uuid := tests.complete_user('41791004502', 'male');
        v_before bigint;
        v_today date;
begin
  perform tests.as_admin();
  insert into public.push_tokens (user_id, token, platform, language) values (w, 'ExponentPushToken[eideideideid00001]', 'ios', 'de');
  v_today := private.local_day(w);

  -- kein Feiertag → nichts
  update public.app_config set value = '[]'::jsonb where key = 'festive_periods';
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_festive(), null::text, 'kein Feiertag');
  perform tests.expect_error('select * from private.festive_overrides', 'permission denied', 'Tabelle direkt: nein');

  -- Ramadan heute → Karte, aber keine Mitteilung
  perform tests.as_admin();
  update public.app_config set value = jsonb_build_array(
    jsonb_build_object('kind', 'ramadan', 'from', v_today - 3, 'to', v_today + 20)) where key = 'festive_periods';
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_festive(), 'ramadan', 'Ramadan');
  perform tests.as_admin();
  perform tests.expect_eq(private.eid_greeting_for(w), false, 'Ramadan: keine Mitteilung');

  -- Eid: erster Tag → Mitteilung einmal, ohne Name/Gespräch
  update public.app_config set value = jsonb_build_array(
    jsonb_build_object('kind', 'eid_fitr', 'from', v_today, 'to', v_today + 2)) where key = 'festive_periods';
  v_before := (select count(*) from net.http_request_queue);
  perform tests.expect_eq(private.eid_greeting_for(w), true, 'Eid: Mitteilung');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'eid', 'Art eid');
  perform tests.expect_eq(tests.last_push_body() ? 'name', false, 'kein Name');
  perform tests.expect_eq((tests.last_push_body() -> 'match') = 'null'::jsonb, true, 'kein Gespräch');
  perform tests.expect_eq(private.eid_greeting_for(w), false, 'nur einmal');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 1::bigint, 'genau eine');

  -- zweiter Eid-Tag: Karte ja, Mitteilung nein
  delete from private.push_outbox where recipient_id = w and kind = 'eid';
  update public.app_config set value = jsonb_build_array(
    jsonb_build_object('kind', 'eid_fitr', 'from', v_today - 1, 'to', v_today + 1)) where key = 'festive_periods';
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_festive(), 'eid_fitr', 'Eid-Karte am 2. Tag');
  perform tests.as_admin();
  perform tests.expect_eq(private.eid_greeting_for(w), false, '2. Tag: keine Mitteilung');

  -- Schalter aus (App darf ihn ändern) → keine Mitteilung
  update public.app_config set value = jsonb_build_array(
    jsonb_build_object('kind', 'eid_adha', 'from', v_today, 'to', v_today + 2)) where key = 'festive_periods';
  perform tests.as_user(w);
  update public.profiles set eid_greeting = false where id = w;
  perform tests.as_admin();
  perform tests.expect_eq(private.eid_greeting_for(w), false, 'Schalter aus');
  update public.profiles set eid_greeting = true where id = w;

  -- Vorspielen nur für Testkonten
  update public.app_config set value = '[]'::jsonb where key = 'festive_periods';
  insert into private.festive_overrides (user_id, kind, first_day, until) values (q, 'eid_adha', true, now() + interval '1 hour');
  perform tests.as_user(q);
  perform tests.expect_eq(public.get_festive(), null::text, 'kein Testkonto: kein Vorspiel');
  perform tests.as_admin();
  update public.profiles set is_tester = true where id = q;
  perform tests.as_user(q);
  perform tests.expect_eq(public.get_festive(), 'eid_adha', 'Testkonto: Vorspiel');
end $$;
