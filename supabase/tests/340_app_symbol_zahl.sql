-- TEST: Zahl auf dem App-Symbol: gleich wie im Tab, nur für den Server abrufbar
do $$
declare w   uuid := tests.complete_user('41791003401', 'female');
        m   uuid := tests.complete_user('41791003402', 'male');
        mid uuid := tests.make_match(w, m);
begin
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_inbox_count(), 1, 'neues Match zählt 1');
  perform tests.expect_error(format('select public.push_badge(%L)', w), 'permission denied', 'App darf push_badge nicht');
  perform tests.as_anon();
  perform tests.expect_error(format('select public.push_badge(%L)', w), 'permission denied', 'Besucher auch nicht');
  perform tests.as_admin();
  perform tests.expect_eq(public.push_badge(w), 1, 'Server: gleiche Zahl');
  insert into public.messages (match_id, sender_id, body) values (mid, m, 'Salam'), (mid, m, 'Wie geht es dir?');
  perform tests.expect_eq(public.push_badge(w), 2, 'zwei ungelesene Nachrichten');
  perform tests.expect_eq(public.push_badge(m), 1, 'eigene Nachrichten zählen nicht, neues Match schon');
  execute 'reset role';
end $$;
