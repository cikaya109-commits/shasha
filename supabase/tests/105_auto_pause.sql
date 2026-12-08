-- TEST: Auto-Pause: nach 3 Meldungen verschiedener Personen pausiert, vorher nicht
do $$
declare m  uuid := tests.complete_user('41791001201', 'male');
        w1 uuid := tests.complete_user('41791001202', 'female');
        w2 uuid := tests.complete_user('41791001203', 'female');
        w3 uuid := tests.complete_user('41791001204', 'female');
begin
  perform tests.make_match(m, w1);
  perform tests.make_match(m, w2);
  perform tests.make_match(m, w3);
  perform tests.as_user(w1);
  perform public.report_user(m, 'money', null, false);
  perform public.report_user(m, 'money', null, false);   -- doppelt zählt nicht
  perform tests.as_user(w2);
  perform public.report_user(m, 'fake', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is null, true, 'nach 2 Personen noch aktiv');
  perform tests.as_user(w3);
  perform public.report_user(m, 'harassment', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is not null, true, 'nach 3 Personen pausiert');
end $$;

-- TEST: Auto-Pause: pausiertes Konto ist unsichtbar, sieht niemanden, Chats bleiben
do $$
declare m  uuid := tests.complete_user('41791001211', 'male');
        w  uuid := tests.complete_user('41791001212', 'female');
        w2 uuid := tests.complete_user('41791001213', 'female');
        mid uuid := tests.make_match(m, w);
begin
  perform tests.as_user(w2);
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions() where id = m), 1::bigint, 'vorher vorgeschlagen');
  execute 'reset role';
  update public.profiles set review_paused_at = now() where id = m;
  perform tests.as_user(w2);
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions() where id = m), 0::bigint, 'offener Vorschlag verschwindet');
  perform tests.expect_error(format('select public.express_interest(%L)', m), 'not_available', 'kein Interesse an pausiertem Konto');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions()), 0::bigint, 'pausiertes Konto sieht niemanden');
  perform public.send_message(mid, 'Chat geht weiter');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 1::bigint, 'Gegenüber liest weiter');
  perform tests.expect_eq((select count(*) from public.get_matches() where match_id = mid), 1::bigint, 'Match bleibt in der Liste');
  execute 'reset role';
end $$;

-- TEST: Auto-Pause: verworfene Meldungen und gesperrte Meldende zählen nicht; Freigabe durch Moderation
do $$
declare m  uuid := tests.complete_user('41791001221', 'male');
        w1 uuid := tests.complete_user('41791001222', 'female');
        w2 uuid := tests.complete_user('41791001223', 'female');
        w3 uuid := tests.complete_user('41791001224', 'female');
        w4 uuid := tests.complete_user('41791001225', 'female');
begin
  perform tests.make_match(m, w1); perform tests.make_match(m, w2);
  perform tests.make_match(m, w3); perform tests.make_match(m, w4);
  perform tests.as_user(w1); perform public.report_user(m, 'fake', null, false);
  perform tests.as_user(w2); perform public.report_user(m, 'fake', null, false);
  execute 'reset role';
  update public.reports set status = 'dismissed' where reporter_id = w1;
  update public.profiles set account_status = 'banned' where id = w2;
  perform tests.as_user(w3); perform public.report_user(m, 'fake', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is null, true, 'verworfen + gesperrt zählen nicht');
  update public.profiles set account_status = 'active' where id = w2;
  perform tests.as_user(w4); perform public.report_user(m, 'fake', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is not null, true, 'jetzt 3 gültige');
  perform public.moderation_resume(m);
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is null, true, 'freigegeben');
  perform tests.expect_eq((select count(*) from public.reports where reported_id = m and status = 'open'), 0::bigint, 'Meldungen als geprüft markiert');
end $$;

-- TEST: Auto-Pause: die App kann die Pause weder setzen noch aufheben
do $$
declare m uuid := tests.complete_user('41791001231', 'male');
begin
  update public.profiles set review_paused_at = now() where id = m;
  perform tests.as_user(m);
  perform tests.expect_error(format('update public.profiles set review_paused_at = null where id = %L', m), 'permission denied', 'Pause nicht selbst aufheben');
  perform tests.expect_error(format('select public.moderation_resume(%L)', m), 'permission denied', 'Freigabe nur Moderation');
  execute 'reset role';
end $$;
