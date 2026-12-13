-- TEST: Anrufe: nur im eigenen aktiven Match, Fremde nicht, besetzt, nur Angerufene nimmt ab, Auflegen
do $$
declare w  uuid := tests.complete_user('41791003201', 'female');
        m  uuid := tests.complete_user('41791003202', 'male');
        x  uuid := tests.complete_user('41791003203', 'male');
        mid uuid := tests.make_match(w, m);
        r record;
        cid uuid;
begin
  perform tests.as_user(w);
  select * into r from public.start_call(mid, 'video');
  cid := r.call_id;
  perform tests.expect_eq(r.max_seconds, 1800, 'gratis: höchstens 30 Minuten');
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'audio'), 'busy', 'zweiter Anruf: besetzt');
  perform tests.expect_error(format('select * from public.answer_call(%L)', cid), 'not_available', 'Anrufende kann nicht selbst abnehmen');

  perform tests.as_user(x);
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'audio'), 'not_available', 'Fremder kann nicht anrufen');
  perform tests.expect_error(format('select * from public.answer_call(%L)', cid), 'not_available', 'Fremder kann nicht abnehmen');
  perform tests.expect_error(format('select public.end_call(%L)', cid), 'not_available', 'Fremder kann nicht auflegen');
  perform tests.expect_eq((select count(*) from public.calls), 0::bigint, 'Fremder sieht keine Anrufe');

  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.calls where id = cid), 1::bigint, 'Angerufener sieht den Anruf');
  select * into r from public.answer_call(cid);
  perform tests.expect_eq((select status from public.calls where id = cid), 'active', 'abgenommen');
  perform public.end_call(cid);
  perform tests.expect_eq((select status from public.calls where id = cid), 'ended', 'aufgelegt');

  -- direkt in die Tabelle schreiben geht nicht
  perform tests.expect_error(format('update public.calls set max_seconds = 99999 where id = %L', cid), 'permission denied', 'Tabelle nicht änderbar');
  perform tests.expect_error(format('insert into public.calls (match_id, caller_id, callee_id, kind, max_seconds) values (%L, %L, %L, %L, 60)', mid, m, w, 'audio'), 'permission denied', 'kein direktes Anlegen');

  -- Ablehnen
  select * into r from public.start_call(mid, 'audio');
  perform tests.as_user(w);
  perform public.end_call(r.call_id);
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'declined', 'abgelehnt');

  -- Dienstfunktion nur für den Server
  perform tests.expect_error(format('select * from public.call_access(%L, %L)', cid, w), 'permission denied', 'call_access nicht für die App');
  perform tests.as_anon();
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'audio'), 'permission denied', 'ohne Anmeldung: nein');
  execute 'reset role';
end $$;

-- TEST: Anrufe: Tageslimit 30 Min. gratis / 60 Min. Gold, kürzere Seite zählt, Anrufe ausschalten, Notschalter
do $$
declare w  uuid := tests.complete_user('41791003211', 'female');
        m  uuid := tests.complete_user('41791003212', 'male');
        mid uuid := tests.make_match(w, m);
        r record;
begin
  -- Gold für w: 60 Min.; m gratis: 30 Min. → Anruf höchstens 30 Min.
  perform tests.as_admin();
  perform public.apply_subscription(w, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  perform tests.as_user(w);
  perform tests.expect_eq((select limit_seconds from public.get_call_minutes()), 3600, 'Gold: 60 Minuten');
  select * into r from public.start_call(mid, 'audio');
  perform tests.expect_eq(r.max_seconds, 1800, 'mit Gratis-Person: 30 Minuten');
  perform public.end_call(r.call_id);

  -- m hat heute schon 29,5 Min. telefoniert → kein neuer Anruf mehr
  perform tests.as_admin();
  insert into public.calls (match_id, caller_id, callee_id, kind, status, max_seconds, started_at, ended_at)
  values (mid, m, w, 'audio', 'ended', 1800, now() - interval '40 minutes', now() - interval '40 minutes' + interval '1770 seconds');
  perform tests.as_user(w);
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'audio'), 'no_minutes_other', 'Gegenüber ohne Minuten');
  perform tests.as_user(m);
  perform tests.expect_eq((select remaining_seconds from public.get_call_minutes()), 30, 'm: noch 30 Sekunden');
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'audio'), 'no_minutes_me', 'selbst ohne Minuten');

  -- Anrufe ausgeschaltet
  perform tests.as_admin();
  delete from public.calls where match_id = mid;
  update public.profiles set calls_allowed = false where id = m;
  perform tests.as_user(w);
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'audio'), 'calls_off_other', 'Gegenüber hat Anrufe aus');

  -- Notschalter Video
  perform tests.as_admin();
  update public.profiles set calls_allowed = true where id = m;
  update public.app_config set value = 'false' where key = 'video_enabled';
  perform tests.as_user(w);
  perform tests.expect_error(format('select * from public.start_call(%L, %L)', mid, 'video'), 'video_disabled', 'Video aus');
  select * into r from public.start_call(mid, 'audio');
  perform tests.expect_eq(r.max_seconds > 0, true, 'Audio geht weiter');
  perform tests.as_admin();
  update public.app_config set value = 'true' where key = 'video_enabled';
  execute 'reset role';
end $$;
