-- TEST: Melden: mit Grund, Text und Blockieren; gemeldete Person merkt nichts
do $$
declare w uuid := tests.complete_user('41791001001', 'female');
        m uuid := tests.complete_user('41791001002', 'male');
        mid uuid := tests.make_match(w, m);
        r public.reports;
begin
  perform tests.as_user(w);
  perform public.report_user(m, 'harassment', E'  Er schreibt​ beleidigende Dinge  ', true);
  execute 'reset role';
  select * into r from public.reports where reporter_id = w;
  perform tests.expect_eq(r.reported_id, m, 'Meldung gespeichert');
  perform tests.expect_eq(r.reason::text, 'harassment', 'Grund');
  perform tests.expect_eq(r.note, 'Er schreibt beleidigende Dinge', 'Text bereinigt');
  perform tests.expect_eq(r.match_id, mid, 'Match vermerkt');
  perform tests.expect_eq(r.status, 'open', 'offen');
  perform tests.expect_eq((select count(*) from public.blocks where blocker_id = w and blocked_id = m), 1::bigint, 'auch blockiert');
  perform tests.expect_eq((select status from public.matches where id = mid), 'ended', 'Match beendet');
end $$;

-- TEST: Melden: niemand kann Meldungen lesen, ändern oder direkt schreiben
do $$
declare w uuid := tests.complete_user('41791001011', 'female');
        m uuid := tests.complete_user('41791001012', 'male');
        mid uuid := tests.make_match(w, m);
begin
  perform tests.as_user(w);
  perform public.report_user(m, 'fake', null, false);
  perform tests.expect_error('select count(*) from public.reports', 'permission denied', 'Meldende liest nicht');
  perform tests.expect_error(format($q$insert into public.reports (reporter_id, reported_id, reason) values (%L, %L, 'fake')$q$, w, m), 'permission denied', 'nicht direkt schreiben');
  perform tests.as_user(m);
  perform tests.expect_error('select count(*) from public.reports', 'permission denied', 'Gemeldeter liest nicht');
  perform tests.expect_error(format('delete from public.reports where reported_id = %L', m), 'permission denied', 'nicht löschen');
  execute 'reset role';
  perform tests.expect_eq((select count(*) from public.blocks where blocker_id = w), 0::bigint, 'ohne Blockieren kein Block');
  perform tests.expect_eq((select status from public.matches where id = mid), 'active', 'Match bleibt');
end $$;

-- TEST: Melden: nur Profile, die man kennt; nicht sich selbst; doppelt zählt einmal; Bremse 10 pro Tag
do $$
declare w uuid := tests.complete_user('41791001021', 'female');
        m uuid := tests.complete_user('41791001022', 'male');
        x uuid := tests.complete_user('41791001023', 'male');
        s uuid := tests.complete_user('41791001024', 'male');
        i integer;
        o uuid;
begin
  perform tests.make_match(w, m);
  insert into public.daily_suggestions (user_id, day, suggested_id, rank) values (w, current_date, s, 1);
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.report_user(%L, %L, null, false)', x, 'fake'), 'not_available', 'unbekanntes Profil');
  perform tests.expect_error(format('select public.report_user(%L, %L, null, false)', w, 'fake'), 'not_available', 'sich selbst');
  perform tests.expect_error(format('select public.report_user(%L, %L, %L, false)', m, 'other', repeat('x', 501)), 'note_too_long', 'Text zu lang');
  perform public.report_user(s, 'photos', null, false);   -- aus dem Vorschlag
  perform public.report_user(m, 'fake', null, false);
  perform public.report_user(m, 'money', 'nochmal', false);
  execute 'reset role';
  perform tests.expect_eq((select count(*) from public.reports where reporter_id = w), 2::bigint, 'doppelt zählt einmal');
  perform tests.expect_eq((select reason::text from public.reports where reporter_id = w and reported_id = m), 'fake', 'erste Meldung bleibt');

  for i in 1..8 loop
    o := tests.complete_user('4179100110' || i, 'male');
    insert into public.daily_suggestions (user_id, day, suggested_id, rank) values (w, current_date, o, 1 + i);
    perform tests.as_user(w);
    perform public.report_user(o, 'fake', null, false);
    execute 'reset role';
  end loop;
  o := tests.complete_user('41791001109', 'male');
  insert into public.daily_suggestions (user_id, day, suggested_id, rank) values (w, current_date, o, 20);
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.report_user(%L, %L, null, false)', o, 'fake'), 'too_many_reports', '11. Meldung');
  execute 'reset role';
end $$;

-- TEST: Melden: auch wenn man bereits blockiert wurde, geht die Meldung durch
do $$
declare w uuid := tests.complete_user('41791001031', 'female');
        m uuid := tests.complete_user('41791001032', 'male');
begin
  perform tests.make_match(w, m);
  perform tests.as_user(m);
  perform public.block_user(w);
  perform tests.as_user(w);
  perform public.report_user(m, 'harassment', null, true);
  execute 'reset role';
  perform tests.expect_eq((select count(*) from public.reports where reporter_id = w), 1::bigint, 'Meldung trotz Blockierung');
end $$;
