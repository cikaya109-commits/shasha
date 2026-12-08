-- TEST: Push: Gerät anmelden – nur gültige Adressen, nur der Server kann sie lesen, höchstens 5 pro Person
do $$
declare w uuid := tests.complete_user('41791001601', 'female');
        m uuid := tests.complete_user('41791001602', 'male');
begin
  perform tests.as_user(w);
  perform public.register_push_token('ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]', 'ios', 'ar');
  perform tests.expect_error($q$select public.register_push_token('http://boese', 'ios', 'de')$q$, 'check', 'ungültige Adresse');
  perform tests.expect_error('select * from public.push_tokens', 'permission denied', 'App kann Adressen nicht lesen');
  for i in 1..6 loop
    perform public.register_push_token('ExponentPushToken[bbbbbbbbbbbbbbbbbbb' || i || ']', 'android', 'xx');
  end loop;
  -- dasselbe Gerät meldet sich mit anderem Konto an → gehört jetzt dem anderen
  perform tests.as_user(m);
  perform public.register_push_token('ExponentPushToken[bbbbbbbbbbbbbbbbbbb6]', 'android', 'de');
  perform public.unregister_push_token('ExponentPushToken[bbbbbbbbbbbbbbbbbbb5]');   -- fremdes Gerät: nichts passiert
  execute 'reset role';
  perform tests.expect_eq((select count(*) from public.push_tokens where user_id = w), 4::bigint, 'höchstens 5, eines gewechselt');
  perform tests.expect_eq((select user_id from public.push_tokens where token = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbb6]'), m, 'Gerät gewechselt');
  perform tests.expect_eq((select language from public.push_tokens where token = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbb4]'), 'en', 'unbekannte Sprache → en');
  perform tests.expect_eq(public.push_hook_valid('falsch'), false, 'falsches Passwort');
end $$;

-- TEST: Push: neue Nachricht → Gegenüber, ohne Text (Standard), höchstens 1 pro Minute und Chat
do $$
declare w uuid := tests.complete_user('41791001611', 'female');
        m uuid := tests.complete_user('41791001612', 'male');
        mid uuid := tests.make_match(w, m);
        n bigint;
begin
  perform tests.as_user(w);
  perform public.register_push_token('ExponentPushToken[wwwwwwwwwwwwwwwwwwww]', 'ios', 'de');
  perform tests.as_user(m);
  perform public.send_message(mid, 'Salam, wie geht es dir?');
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = w), 1::bigint, 'eine Benachrichtigung');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'message', 'Art Nachricht');
  perform tests.expect_eq(tests.last_push_body() ->> 'text', null, 'Standard: kein Text');
  perform tests.expect_eq(tests.last_push_body() ->> 'name', null, 'Standard: kein Name');
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = m), 0::bigint, 'Absender bekommt nichts');
  perform tests.as_user(m);
  perform public.send_message(mid, 'Noch eine');
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = w), 1::bigint, 'nicht zweimal in einer Minute');
  update private.push_outbox set created_at = now() - interval '2 minutes' where recipient_id = w;
  perform tests.as_user(m);
  perform public.send_message(mid, 'Und jetzt?');
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = w), 2::bigint, 'nach einer Minute wieder');
end $$;

-- TEST: Push: Vorschau eingeschaltet → Name und gekürzter Text; ausgeblendete Nachricht ohne Text
do $$
declare w uuid := tests.complete_user('41791001621', 'female');
        m uuid := tests.complete_user('41791001622', 'male');
        mid uuid := tests.make_match(w, m);
begin
  update public.profiles set push_preview = true where id = w;
  perform tests.as_user(w);
  perform public.register_push_token('ExponentPushToken[vvvvvvvvvvvvvvvvvvvv]', 'ios', 'de');
  perform tests.as_user(m);
  perform public.send_message(mid, repeat('a', 120));
  execute 'reset role';
  perform tests.expect_eq(tests.last_push_body() ->> 'name', 'Test', 'Name des Absenders');
  perform tests.expect_eq(char_length(tests.last_push_body() ->> 'text'), 80, 'Text gekürzt auf 80');
  delete from private.push_outbox where recipient_id = w;
  perform tests.as_user(m);
  perform public.send_message(mid, 'Ruf mich an: 079 123 45 67');
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id = w), 1::bigint, 'ausgeblendete Nachricht meldet sich');
  perform tests.expect_eq(tests.last_push_body() ->> 'text', null, 'aber ohne Text');
end $$;

-- TEST: Push: keine Benachrichtigung wenn ausgeschaltet, blockiert, beendet oder ohne Gerät
do $$
declare w uuid := tests.complete_user('41791001631', 'female');
        m uuid := tests.complete_user('41791001632', 'male');
        w2 uuid := tests.complete_user('41791001633', 'female');
        mid uuid := tests.make_match(w, m);
        mid2 uuid := tests.make_match(w2, m);
begin
  perform tests.as_user(w);
  perform public.register_push_token('ExponentPushToken[xxxxxxxxxxxxxxxxxxxx]', 'ios', 'de');
  update public.profiles set push_enabled = false where id = w;
  perform tests.as_user(m);
  perform public.send_message(mid, 'Hallo');
  perform public.send_message(mid2, 'Hallo');               -- w2 hat kein Gerät
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id in (w, w2)), 0::bigint, 'ausgeschaltet / kein Gerät');
  update public.profiles set push_enabled = true where id = w;
  insert into public.blocks (blocker_id, blocked_id) values (w, m);
  perform tests.expect_eq(private.queue_push(w, mid, 'message', m, 'x'), false, 'blockiert');
  delete from public.blocks where blocker_id = w;
  update public.matches set status = 'ended' where id = mid;
  perform tests.expect_eq(private.queue_push(w, mid, 'message', m, 'x'), false, 'beendet');
  update public.matches set status = 'active' where id = mid;
  perform tests.expect_eq(private.queue_push(w, mid, 'message', w2, 'x'), false, 'Absender gehört nicht zum Match');
  perform tests.expect_eq(private.queue_push(w, mid, 'message', m, 'x'), true, 'sonst ja');
end $$;

-- TEST: Push: neuer Match → nur die andere Person
do $$
declare w uuid := tests.complete_user('41791001641', 'female');
        m uuid := tests.complete_user('41791001642', 'male');
begin
  perform tests.as_user(w);
  perform public.register_push_token('ExponentPushToken[mmmmmmmmmmmmmmmmmmmm]', 'android', 'tr');
  perform tests.as_user(m);
  perform public.register_push_token('ExponentPushToken[nnnnnnnnnnnnnnnnnnnn]', 'ios', 'de');
  execute 'reset role';   -- Anmeldung als m bleibt (wie in express_interest), Match direkt anlegen
  insert into public.matches (user_a, user_b) values (least(w, m), greatest(w, m));
  execute 'reset role';
  perform tests.expect_eq((select recipient_id from private.push_outbox where kind = 'match' and recipient_id in (w, m)), w, 'nur die andere Person');
  perform tests.expect_eq((select count(*) from private.push_outbox where recipient_id in (w, m)), 1::bigint, 'genau eine');
end $$;

-- TEST: Push: App darf nur eigene Schalter ändern
do $$
declare w uuid := tests.complete_user('41791001651', 'female');
        m uuid := tests.complete_user('41791001652', 'male');
begin
  perform tests.as_user(w);
  update public.profiles set push_enabled = false, push_preview = true where id = w;
  update public.profiles set push_enabled = false where id = m;
  execute 'reset role';
  perform tests.expect_eq((select push_enabled::text || push_preview::text from public.profiles where id = w), 'falsetrue', 'eigene Schalter');
  perform tests.expect_eq((select push_enabled from public.profiles where id = m), true, 'fremde nicht');
  perform tests.as_user(w);
  perform tests.expect_error('select * from private.push_outbox', 'permission denied', 'Ausgang geheim');
  perform tests.expect_error($q$select private.queue_push(gen_random_uuid(), gen_random_uuid(), 'match', gen_random_uuid(), null)$q$, 'permission denied', 'Versand nicht direkt aufrufbar');
  execute 'reset role';
end $$;
