-- TEST: Hinweise: Zahl = ungelesene Nachrichten + neue, noch nie geöffnete Matches
do $$
declare w  uuid := tests.complete_user('41791000601', 'female');
        m1 uuid := tests.complete_user('41791000602', 'male');
        m2 uuid := tests.complete_user('41791000603', 'male');
        m3 uuid := tests.complete_user('41791000604', 'male');
        a uuid := tests.make_match(w, m1);
        b uuid := tests.make_match(w, m2);
begin
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_inbox_count(), 2, '2 neue Matches');
  perform public.mark_chat_read(a);
  perform tests.expect_eq(public.get_inbox_count(), 1, 'nach Öffnen nur noch 1');
  perform tests.as_user(m1);
  perform public.send_message(a, 'Salam');
  perform public.send_message(a, 'Wie geht es dir?');
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_inbox_count(), 3, '2 ungelesene + 1 neuer Match');
  perform tests.as_user(m2);
  perform public.send_message(b, 'Hallo');
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_inbox_count(), 3, 'neuer Match mit 1 Nachricht zählt 1, nicht 2');
  perform public.mark_chat_read(a);
  perform public.mark_chat_read(b);
  perform tests.expect_eq(public.get_inbox_count(), 0, 'alles gelesen');
  perform tests.as_user(m3);
  perform tests.expect_eq(public.get_inbox_count(), 0, 'ohne Match 0');
  execute 'reset role';
end $$;

-- TEST: Hinweise: blockierte und beendete Matches zählen nicht
do $$
declare w  uuid := tests.complete_user('41791000611', 'female');
        m1 uuid := tests.complete_user('41791000612', 'male');
        m2 uuid := tests.complete_user('41791000613', 'male');
        a uuid := tests.make_match(w, m1);
        b uuid := tests.make_match(w, m2, 'ended');
begin
  perform tests.as_user(m1);
  perform public.send_message(a, 'Salam');
  perform public.block_user(w);
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_inbox_count(), 0, 'nichts mehr zu zählen');
  execute 'reset role';
end $$;
