-- TEST: Fokus-Hinweis: bei 3 offenen Gesprächen kein neues Interesse (auch mit Nachricht, ohne Guthaben-Abzug); wartende Gespräche zählen nicht in der Zahl
do $$
declare m  uuid := tests.complete_user('41791004301', 'male');
        w1 uuid := tests.complete_user('41791004302', 'female');
        w2 uuid := tests.complete_user('41791004303', 'female');
        w3 uuid := tests.complete_user('41791004304', 'female');
        w4 uuid := tests.complete_user('41791004305', 'female');
        w5 uuid := tests.complete_user('41791004306', 'female');
        f  jsonb;
        v_wait uuid;
begin
  perform tests.as_user(m);
  perform public.get_daily_suggestions();
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.daily_suggestions where user_id = m and suggested_id in (w4, w5)), 2::bigint, 'w4, w5 vorgeschlagen');

  -- 2 Gespräche: Interesse geht
  perform tests.make_match(m, w1);
  perform tests.make_match(m, w2);
  perform tests.as_user(m);
  f := public.get_focus_status();
  perform tests.expect_eq((f->>'active')::int, 2, '2 belegt');
  perform tests.expect_eq((f->>'full')::boolean, false, 'nicht voll');

  -- 3 Gespräche: kein Interesse, keine Nachricht, Guthaben bleibt; Überspringen geht
  perform tests.as_admin();
  perform tests.make_match(m, w3);
  perform public.record_note_purchase(m, 'tx-fokus', 'ch.unickat.shayra.note.1', 'play_store');
  perform tests.as_user(m);
  perform tests.expect_eq((public.get_focus_status()->>'full')::boolean, true, 'voll');
  perform tests.expect_error(format('select * from public.express_interest(%L)', w4), 'focus_full', 'Interesse: zuerst beenden');
  perform tests.expect_eq(public.express_interest_with_note(w4, 'Salam, dein Profil gefällt mir.')->>'error', 'focus_full', 'Nachricht: zuerst beenden');
  perform tests.expect_eq((select g.credits from public.get_note_status() g), 1, 'Guthaben unverändert');
  perform public.skip_profile(w5);
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.likes where from_id = m and to_id = w4), 0::bigint, 'nichts gespeichert');
  perform tests.expect_eq((select count(*) from private.interest_notes where from_id = m), 0::bigint, 'keine Nachricht gespeichert');

  -- Gespräch beendet → Platz frei → Interesse geht wieder
  update public.matches set status = 'ended', end_reason = 'friendly', ended_at = now()
   where user_a = least(m, w3) and user_b = greatest(m, w3);
  perform tests.as_user(m);
  perform tests.expect_eq((public.get_focus_status()->>'full')::boolean, false, 'wieder frei');
  perform public.express_interest(w4);
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.likes where from_id = m and to_id = w4 and action = 'interest'), 1::bigint, 'Interesse gespeichert');

  -- Wartendes Gespräch zählt nicht in der grünen/roten Zahl
  v_wait := tests.make_match(w5, w1, 'waiting');
  perform tests.expect_eq(private.inbox_count_for(w5), 0, 'wartend: keine Zahl');
  update public.matches set status = 'active', active_since = now() where id = v_wait;
  perform tests.expect_eq(private.inbox_count_for(w5), 1, 'offen: neue 1');
end $$;
