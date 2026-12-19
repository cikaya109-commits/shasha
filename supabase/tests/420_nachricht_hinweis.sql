-- TEST: Interesse mit Nachricht: Benachrichtigung (ohne Name/Text), grüne/rote Zahl, gelesen nach Öffnen
do $$
declare w  uuid := tests.complete_user('41791004201', 'female');
        m1 uuid := tests.complete_user('41791004202', 'male');
        m2 uuid := tests.complete_user('41791004203', 'male');
        m3 uuid := tests.complete_user('41791004204', 'male');
        v_before bigint;
begin
  perform tests.as_admin();
  insert into public.push_tokens (user_id, token, platform, language) values (w, 'ExponentPushToken[notenotenote00001]', 'android', 'de');

  -- Nachricht kommt an → genau eine Benachrichtigung, ohne Name, Text oder Gespräch
  v_before := (select count(*) from net.http_request_queue);
  insert into public.likes (from_id, to_id, action) values (m1, w, 'interest');
  insert into private.interest_notes (from_id, to_id, note, source) values (m1, w, 'Salam, dein Profil gefällt mir.', 'credit');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 1::bigint, 'eine Benachrichtigung');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'note', 'Art note');
  perform tests.expect_eq(tests.last_push_body() ? 'name', false, 'kein Name');
  perform tests.expect_eq(tests.last_push_body() ? 'text', false, 'kein Text');
  perform tests.expect_eq((tests.last_push_body() -> 'match') = 'null'::jsonb, true, 'kein Gespräch');
  perform tests.expect_eq(public.push_badge(w), 1, 'rote Zahl 1');

  -- zweite Nachricht innerhalb 10 Minuten: keine weitere Benachrichtigung, aber Zahl 2
  v_before := (select count(*) from net.http_request_queue);
  insert into public.likes (from_id, to_id, action) values (m2, w, 'interest');
  insert into private.interest_notes (from_id, to_id, note, source) values (m2, w, 'Assalamu alaikum, gerne kennenlernen.', 'gold_week');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 0::bigint, 'nicht zweimal in 10 Minuten');

  -- App: grüne Zahl und Karte zählen mit; Tabelle bleibt zu
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_inbox_count(), 2, 'grüne Zahl 2');
  perform tests.expect_eq(public.get_unseen_note_count(), 2, 'Karte: 2 neue');
  perform tests.expect_error('update private.interest_notes set seen_at = now()', 'permission denied', 'Tabelle direkt: nein');

  -- andere Person: zählt nichts, kann nichts für mich als gelesen markieren
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_unseen_note_count(), 0, 'Absender: keine Zahl');
  perform public.mark_notes_seen();
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_unseen_note_count(), 2, 'fremdes Markieren wirkt nicht');

  -- Seite geöffnet → gelesen
  perform public.mark_notes_seen();
  perform tests.expect_eq(public.get_inbox_count(), 0, 'grüne Zahl weg');
  perform tests.expect_eq(public.get_unseen_note_count(), 0, 'Karte: keine neuen');

  -- blockiert → zählt nicht; Benachrichtigungen aus → keine Benachrichtigung
  perform tests.as_admin();
  delete from private.push_outbox where recipient_id = w and kind = 'note';
  insert into public.blocks (blocker_id, blocked_id) values (w, m3);
  v_before := (select count(*) from net.http_request_queue);
  insert into public.likes (from_id, to_id, action) values (m3, w, 'interest');
  insert into private.interest_notes (from_id, to_id, note, source) values (m3, w, 'Hallo, wie geht es dir?', 'credit');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 0::bigint, 'blockiert: keine Benachrichtigung');
  perform tests.expect_eq(public.push_badge(w), 0, 'blockiert: keine Zahl');
  delete from public.blocks where blocker_id = w and blocked_id = m3;
  update public.profiles set push_enabled = false where id = w;
  delete from private.interest_notes where from_id = m3;
  v_before := (select count(*) from net.http_request_queue);
  insert into private.interest_notes (from_id, to_id, note, source) values (m3, w, 'Hallo, wie geht es dir?', 'credit');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 0::bigint, 'Benachrichtigungen aus: keine');
  perform tests.expect_eq(public.push_badge(w), 1, 'Zahl trotzdem 1');
end $$;
