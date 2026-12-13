-- TEST: Anrufe enden bei Blockieren, Gespräch beenden, Pause; Anruf-Einträge für Chat und Wali
do $$
declare w   uuid := tests.complete_user('41791003301', 'female');
        m   uuid := tests.complete_user('41791003302', 'male');
        m2  uuid := tests.complete_user('41791003303', 'male');
        g   uuid := tests.new_user('41791003304');
        mid uuid := tests.make_match(w, m);
        mid2 uuid := tests.make_match(w, m2);
        r record; tok text; gid uuid; log jsonb;
begin
  -- Wali einladen und annehmen (vor den Anrufen)
  perform tests.as_user(w);
  select i.token, i.id into tok, gid from public.guardian_invite('father') i;
  perform tests.as_user(g);
  perform public.accept_guardian_invite(tok);
  perform tests.as_admin();
  update public.guardians set accepted_at = now() - interval '1 hour' where id = gid;

  -- 1) laufender Anruf, dann blockiert → beendet
  perform tests.as_user(w);
  select * into r from public.start_call(mid, 'video');
  perform tests.as_user(m);
  perform public.answer_call(r.call_id);
  perform public.block_user(w);
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'ended', 'Blockieren beendet laufenden Anruf');

  -- 2) klingelnder Anruf, dann Pause → verpasst
  perform tests.as_user(w);
  select * into r from public.start_call(mid2, 'audio');
  perform tests.as_admin();
  update public.profiles set is_paused = true where id = m2;
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'missed', 'Pause beendet klingelnden Anruf');
  update public.profiles set is_paused = false where id = m2;

  -- 3) angenommener Anruf, dann Gespräch beendet → beendet; Eintrag mit Dauer
  perform tests.as_user(w);
  select * into r from public.start_call(mid2, 'video');
  perform tests.as_user(m2);
  perform public.answer_call(r.call_id);
  perform tests.as_admin();
  update public.calls set started_at = now() - interval '12 minutes' where id = r.call_id;
  update public.matches set status = 'ended', unmatched_at = now() where id = mid2;
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'ended', 'Match-Ende beendet Anruf');
  update public.matches set status = 'active', unmatched_at = null where id = mid2;

  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.call_log(mid2)), 2::bigint, 'Chat: zwei Anruf-Einträge');
  perform tests.expect_eq((select seconds from public.call_log(mid2) where status = 'ended'), 720, 'Dauer 12 Minuten');
  perform tests.expect_eq((select by_me from public.call_log(mid2) where status = 'ended'), true, 'ich habe angerufen');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.call_log(mid2)), 0::bigint, 'Fremde sehen keine Einträge');

  -- Wali sieht Anrufe (ohne Inhalt) im Chat seiner Begleiteten
  perform tests.as_user(g);
  log := public.guardian_messages(gid, mid2);
  perform tests.expect_eq((select count(*) from jsonb_array_elements(log) e where e->>'type' = 'call')::int, 2, 'Wali sieht zwei Anrufe');
  perform tests.expect_eq((select (e->>'call_seconds')::int from jsonb_array_elements(log) e where e->>'call_status' = 'ended'), 720, 'Wali sieht Dauer');
  perform tests.expect_eq((select (e->>'from_her')::boolean from jsonb_array_elements(log) e where e->>'call_status' = 'ended'), true, 'sie hat angerufen');
  execute 'reset role';
end $$;
