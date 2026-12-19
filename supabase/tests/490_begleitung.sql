-- TEST: Begleitung im Chat: Zeitfenster, Bedingungen, einmal zeigen, Schalter, nur Beteiligte
do $$
declare w  uuid := tests.complete_user('41791004901', 'female');
        m1 uuid := tests.complete_user('41791004902', 'male');
        x  uuid := tests.complete_user('41791004903', 'male');
        mt uuid;
begin
  mt := tests.make_match(w, m1);
  perform tests.as_user(w);

  -- frisch: nichts
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Tag 0: nichts');

  -- Tag 3, aber kaum Nachrichten → nichts; mit 3 Nachrichten → Gesprächsstarter
  perform tests.as_admin();
  update public.matches set created_at = now() - interval '3 days 1 hour' where id = mt;
  insert into public.messages (match_id, sender_id, body) values (mt, w, 'Salam');
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Tag 3, 1 Nachricht: nichts');
  perform tests.as_admin();
  insert into public.messages (match_id, sender_id, body) values (mt, m1, 'Wa alaikum salam'), (mt, w, 'Wie geht es dir?');
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'starter', 'Tag 3: Gesprächsstarter');
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_companion_step(mt), 'starter', 'beide sehen ihn');

  -- einmal: nach «Später» weg, nur für mich
  perform tests.as_user(w);
  perform public.dismiss_companion_step(mt, 'starter');
  perform public.dismiss_companion_step(mt, 'starter');
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'nach Später: weg');
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_companion_step(mt), 'starter', 'beim anderen noch da');

  -- Tag 7: Wali nur für die Frau, nur ohne aktiven Wali
  perform tests.as_admin();
  update public.matches set created_at = now() - interval '7 days 1 hour' where id = mt;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'wali', 'Tag 7: Wali (Frau)');
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Tag 7: Mann nichts');
  perform tests.as_admin();
  insert into public.guardians (user_id, guardian_id, relation, token_hash, status, expires_at, accepted_at)
  values (w, x, 'father', 'companion-test-hash', 'active', now() + interval '7 days', now());
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'mit Wali: nichts');

  -- Gespräch ruht (keine Nachricht des anderen in 7 Tagen) → nichts
  perform tests.as_admin();
  update public.matches set created_at = now() - interval '10 days 1 hour' where id = mt;
  update public.messages set created_at = now() - interval '8 days' where match_id = mt and sender_id = m1;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Gespräch ruht: nichts');
  perform tests.as_admin();
  update public.messages set created_at = now() where match_id = mt and sender_id = m1;

  -- Tag 10: Anrufen; nicht wenn jemand Anrufe abgeschaltet hat oder schon telefoniert wurde
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'call', 'Tag 10: Anrufen');
  perform tests.as_admin();
  update public.profiles set calls_allowed = false where id = m1;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Anrufe aus: nichts');
  perform tests.as_admin();
  update public.profiles set calls_allowed = true where id = m1;
  insert into public.calls (match_id, caller_id, callee_id, kind, status, max_seconds) values (mt, m1, w, 'audio', 'missed', 60);
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'call', 'verpasster Anruf zählt nicht');
  perform tests.as_admin();
  insert into public.calls (match_id, caller_id, callee_id, kind, status, max_seconds) values (mt, m1, w, 'audio', 'ended', 60);
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'schon telefoniert: nichts');

  -- Tag 14 / 21: Nikah-Fragen, Familie
  perform tests.as_admin();
  update public.matches set created_at = now() - interval '14 days 1 hour' where id = mt;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'nikah', 'Tag 14: Nikah-Fragen');
  perform tests.as_admin();
  update public.matches set created_at = now() - interval '21 days 1 hour' where id = mt;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'family', 'Tag 21: Familie');

  -- Tag 30: Geschichte, nicht wenn schon eine da ist
  perform tests.as_admin();
  update public.matches set created_at = now() - interval '30 days 1 hour' where id = mt;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), 'story', 'Tag 30: Geschichte');
  perform tests.as_admin();
  insert into private.success_stories (match_id, a_id, b_id, a_name, story, status, a_consent_at)
  values (mt, w, m1, 'W.', 'Wir haben uns hier kennengelernt und sind jetzt verheiratet, alhamdulillah.', 'waiting', now());
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Geschichte da: nichts');
  perform tests.as_admin();
  delete from private.success_stories where match_id = mt;

  -- Schalter aus, Notschalter, beendetes Match
  update public.profiles set companion_hints = false where id = w;
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Schalter aus: nichts');
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_companion_step(mt), 'story', 'Schalter gilt nur für mich');
  perform tests.as_admin();
  update public.app_config set value = 'false' where key = 'companion_enabled';
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'Notschalter: nichts');
  perform tests.as_admin();
  update public.app_config set value = 'true' where key = 'companion_enabled';
  update public.matches set status = 'ended' where id = mt;
  perform tests.as_user(m1);
  perform tests.expect_eq(public.get_companion_step(mt), null::text, 'beendet: nichts');

  -- Fremde und ungültige Schritte
  perform tests.as_user(x);
  perform tests.expect_error(format('select public.get_companion_step(%L)', mt), 'not_available', 'Fremder: nicht lesen');
  perform tests.expect_error(format('select public.dismiss_companion_step(%L, %L)', mt, 'story'), 'not_available', 'Fremder: nicht ausblenden');
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.dismiss_companion_step(%L, %L)', mt, 'boost'), 'invalid_step', 'ungültiger Schritt');
  perform tests.expect_error('select * from private.companion_seen', 'permission denied', 'Tabelle privat');
  perform tests.as_anon();
  perform tests.expect_error(format('select public.get_companion_step(%L)', mt), 'permission denied', 'ohne Konto: nein');

  -- Datenauskunft enthält die gesehenen Hinweise
  perform tests.as_user(w);
  perform tests.expect_eq(jsonb_array_length(public.export_my_data() -> 'companion_hints_seen'), 1, 'Auskunft: 1 Hinweis');
  perform tests.as_admin();
end $$;
