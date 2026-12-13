-- TEST: Tipp-Anzeige: nur die zwei im aktiven Match dürfen senden/empfangen; Fremde, wartende und beendete Matches, Wali nicht
do $$
declare w uuid := tests.complete_user('41791003001', 'female');
        m uuid := tests.complete_user('41791003002', 'male');
        x uuid := tests.complete_user('41791003003', 'male');
        w2 uuid := tests.complete_user('41791003004', 'female');
        mid uuid := tests.make_match(w, m);
        wait_mid uuid := tests.make_match(w2, x, 'waiting');
begin
  perform tests.as_user(w);
  perform tests.expect_eq(private.typing_allowed('typing:' || mid), true, 'Frau im Match: ja');
  perform tests.expect_eq(private.typing_allowed('typing:' || wait_mid), false, 'fremdes Match: nein');
  perform tests.expect_eq(private.typing_allowed('chat:' || mid), false, 'anderer Kanal: nein');
  perform tests.expect_eq(private.typing_allowed('typing:kein-uuid'), false, 'kaputter Name: nein');
  -- Senden über Realtime (Regel auf realtime.messages)
  perform set_config('realtime.topic', 'typing:' || mid, true);
  insert into realtime.messages (topic, extension, event, payload, private)
    values ('typing:' || mid, 'broadcast', 'typing', jsonb_build_object('on', true), true);
  perform tests.as_user(m);
  perform tests.expect_eq(private.typing_allowed('typing:' || mid), true, 'Mann im Match: ja');
  perform tests.as_user(x);
  perform tests.expect_eq(private.typing_allowed('typing:' || mid), false, 'Fremder: nein');
  perform tests.expect_eq(private.typing_allowed('typing:' || wait_mid), false, 'wartendes Match: nein');
  perform set_config('realtime.topic', 'typing:' || mid, true);
  perform tests.expect_error(format('insert into realtime.messages (topic, extension, event, payload, private) values (%L, %L, %L, %L, true)',
    'typing:' || mid, 'broadcast', 'typing', '{"on":true}'), 'row-level security', 'Fremder kann nicht senden');
  perform tests.as_anon();
  perform tests.expect_error(format('select private.typing_allowed(%L)', 'typing:' || mid), 'permission denied', 'ohne Anmeldung: nein');
  execute 'reset role';
  update public.matches set status = 'ended', end_reason = 'friendly', ended_at = now() where id = mid;
  perform tests.as_user(w);
  perform tests.expect_eq(private.typing_allowed('typing:' || mid), false, 'beendet: nein');
  execute 'reset role';
end $$;
