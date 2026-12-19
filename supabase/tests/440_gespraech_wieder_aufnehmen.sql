-- TEST: Gespräch wieder aufnehmen: nur wer freundlich beendet hat, 3 Tage, einmal, andere Person stimmt zu, freie Plätze, nicht nach Stille
do $$
declare a  uuid := tests.complete_user('41791004401', 'male');
        b  uuid := tests.complete_user('41791004402', 'female');
        c  uuid := tests.complete_user('41791004403', 'female');
        x1 uuid := tests.complete_user('41791004404', 'male');
        x2 uuid := tests.complete_user('41791004405', 'male');
        x3 uuid := tests.complete_user('41791004406', 'male');
        mb uuid;
        mc uuid;
        st jsonb;
        v_before bigint;
        v_count int;
begin
  perform tests.as_admin();
  insert into public.push_tokens (user_id, token, platform, language) values
    (a, 'ExponentPushToken[resumeresume00001]', 'ios', 'de'),
    (b, 'ExponentPushToken[resumeresume00002]', 'android', 'de');
  mb := tests.make_match(a, b);
  mc := tests.make_match(a, c);

  -- a beendet freundlich mit b
  perform tests.as_user(a);
  perform public.end_conversation(mb);
  st := public.get_resume_status(mb);
  perform tests.expect_eq((st->>'can_request')::boolean, true, 'a darf fragen');
  perform tests.as_user(b);
  perform tests.expect_eq((public.get_resume_status(mb)->>'can_request')::boolean, false, 'b darf nicht fragen');
  perform tests.expect_eq(public.request_resume(mb)->>'error', 'not_available', 'b: Anfrage nein');
  perform tests.expect_error('select * from private.match_resumes', 'permission denied', 'Tabelle direkt: nein');
  perform tests.as_user(c);
  perform tests.expect_error(format('select public.get_resume_status(%L)', mb), 'not_available', 'Fremde sehen nichts');

  -- a fragt → b bekommt Mitteilung + Zahl
  perform tests.as_admin();
  v_count := private.inbox_count_for(b);
  perform tests.as_user(a);
  v_before := (select count(*) from net.http_request_queue);
  perform tests.expect_eq(public.request_resume(mb)->>'ok', 'true', 'Anfrage gesendet');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 1::bigint, 'eine Mitteilung');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'resume', 'Art resume');
  perform tests.expect_eq(public.request_resume(mb)->>'error', 'resume_used', 'nur einmal');
  perform tests.expect_eq((public.get_resume_status(mb)->>'pending_mine')::boolean, true, 'a: wartet');
  perform tests.as_user(b);
  perform tests.expect_eq((public.get_resume_status(mb)->>'pending_for_me')::boolean, true, 'b: Anfrage da');
  perform tests.expect_eq(public.get_inbox_count(), v_count + 1, 'b: grüne Zahl +1');

  -- b hat 3 Gespräche → zuerst eines beenden
  perform tests.as_admin();
  perform tests.make_match(b, x1);
  perform tests.make_match(b, x2);
  perform tests.make_match(b, x3);
  perform tests.as_user(b);
  perform tests.expect_eq(public.answer_resume(mb, true)->>'error', 'focus_full', 'b voll: nein');
  perform tests.as_admin();
  update public.matches set status = 'ended', end_reason = 'friendly', ended_at = now(), ended_by = b
   where user_a = least(b, x3) and user_b = greatest(b, x3);

  -- b sagt Ja → wieder offen, alte Nachrichten bleiben, a bekommt «offen»
  perform tests.as_user(b);
  st := public.answer_resume(mb, true);
  perform tests.expect_eq(st->>'accepted', 'true', 'angenommen');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'open', 'a: Gespräch offen');
  perform tests.as_admin();
  perform tests.expect_eq((select status from public.matches where id = mb), 'active', 'wieder aktiv');
  perform tests.expect_eq((select count(*) from public.messages where match_id = mb and farewell), 1::bigint, 'Abschied bleibt im Verlauf');
  perform tests.as_user(b);
  perform tests.expect_eq(public.answer_resume(mb, true)->>'error', 'not_available', 'nicht zweimal');

  -- nochmals beendet → kein zweites Mal
  perform tests.as_user(a);
  perform public.end_conversation(mb);
  perform tests.expect_eq((public.get_resume_status(mb)->>'can_request')::boolean, false, 'zweites Mal: nein');
  perform tests.expect_eq(public.request_resume(mb)->>'error', 'resume_used', 'zweites Mal: resume_used');

  -- Nein, danke → bleibt beendet, a sieht «nicht angenommen»
  perform public.end_conversation(mc);
  perform public.request_resume(mc);
  perform tests.as_user(c);
  perform tests.expect_eq(public.answer_resume(mc, false)->>'accepted', 'false', 'abgelehnt');
  perform tests.as_admin();
  perform tests.expect_eq((select status from public.matches where id = mc), 'ended', 'bleibt beendet');
  perform tests.as_user(a);
  perform tests.expect_eq((public.get_resume_status(mc)->>'declined')::boolean, true, 'a: nicht angenommen');

  -- nach 3 Tagen und nach Stille: nein
  perform tests.as_admin();
  delete from private.match_resumes where match_id = mc;
  update public.matches set ended_at = now() - interval '4 days' where id = mc;
  perform tests.as_user(a);
  perform tests.expect_eq(public.request_resume(mc)->>'error', 'resume_expired', 'nach 3 Tagen: nein');
  perform tests.as_admin();
  update public.matches set ended_at = now(), end_reason = 'silence', ended_by = null where id = mc;
  perform tests.as_user(a);
  perform tests.expect_eq(public.request_resume(mc)->>'error', 'not_available', 'nach Stille: nein');
end $$;
