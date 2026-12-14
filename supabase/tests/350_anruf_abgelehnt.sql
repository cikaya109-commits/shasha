-- TEST: Ablehnen über die iPhone-Anrufanzeige (Anrufer trägt «abgelehnt» ein)
do $$
declare a  uuid := tests.complete_user('41791003501', 'female');
        b  uuid := tests.complete_user('41791003502', 'male');
        x  uuid := tests.complete_user('41791003503', 'male');
        mid uuid := tests.make_match(a, b);
        r record;
begin
  -- Fremde und Angerufene können nichts ändern
  perform tests.as_user(a);
  select * into r from public.start_call(mid, 'audio');
  perform tests.as_user(x);
  perform public.call_declined(r.call_id);
  perform tests.as_user(b);
  perform public.call_declined(r.call_id);
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'ringing', 'nur der Anrufer darf «abgelehnt» eintragen');

  -- Anrufer meldet Ablehnung → declined
  perform tests.as_user(a);
  perform public.call_declined(r.call_id);
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'declined', 'Ablehnung eingetragen');

  -- Laufender Anruf wird dadurch nie beendet
  select * into r from public.start_call(mid, 'video');
  perform tests.as_user(b);
  perform public.answer_call(r.call_id);
  perform tests.as_user(a);
  perform public.call_declined(r.call_id);
  perform tests.expect_eq((select status from public.calls where id = r.call_id), 'active', 'laufender Anruf bleibt');
  perform public.end_call(r.call_id);
  execute 'reset role';
end $$;
