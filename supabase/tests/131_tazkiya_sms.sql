-- TEST: Tazkiya-SMS: Prüfen ohne Speichern, Code nur für Link und Nummer, höchstens 5 Versuche, 10 Minuten
do $$
declare w  uuid := tests.complete_user('41791001401', 'female');
        o  uuid := tests.complete_user('41791001402', 'female');
        t  text; t2 text; v uuid; v2 uuid; r record; i integer;
        txt text := 'Ich kenne sie aus der Nachbarschaft, sie ist hilfsbereit und ehrlich.';
begin
  update public.profiles set is_tester = true where id = w;   -- Testnummern nur bei Testkonten
  perform tests.as_user(w);
  select token into t from public.create_endorsement_invite('Nachbarin');
  perform tests.as_user(o);
  select token into t2 from public.create_endorsement_invite('Lehrer');
  execute 'reset role';

  -- Prüfen ohne Speichern
  perform tests.expect_eq(public.redeem_endorsement(t, '41790000101', 'Aisha', 'Bekir', 'neighborhood', 6, txt, true, true) is null, true, 'Probelauf ok');
  perform tests.expect_eq((select count(*) from public.endorsements where user_id = w), 0::bigint, 'Probelauf speichert nichts');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 6, %L, true, true)', t, '41790000101', 'Aisha', 'Bekir', 'neighborhood', 'zu kurz'), 'invalid_text', 'Probelauf prüft Regeln');

  -- Testnummern
  perform tests.expect_eq(public.tazkiya_is_test_phone('+41 79 000 01 01'), true, 'Testnummer erkannt');
  perform tests.expect_eq(public.tazkiya_is_test_phone('41791234567'), false, 'echte Nummer');

  -- Bestätigung gehört zu Link und Nummer
  v := public.tazkiya_save_verification(t, '41790000101', null);
  perform tests.expect_error(format('select * from public.tazkiya_use_verification(%L, %L, %L)', v, t, '41790000102'), 'verification_invalid', 'andere Nummer');
  perform tests.expect_error(format('select * from public.tazkiya_use_verification(%L, %L, %L)', v, t2, '41790000101'), 'verification_invalid', 'anderer Link');
  select * into r from public.tazkiya_use_verification(v, t, '41790000101');
  perform tests.expect_eq(r.is_test, true, 'Testnummer ohne Vonage');
  for i in 2..5 loop
    perform public.tazkiya_use_verification(v, t, '41790000101');
  end loop;
  perform tests.expect_error(format('select * from public.tazkiya_use_verification(%L, %L, %L)', v, t, '41790000101'), 'too_many_attempts', 'höchstens 5 Versuche');

  v2 := public.tazkiya_save_verification(t, '41790000101', 'vonage-req-1');
  perform tests.expect_eq((select request_id from public.tazkiya_use_verification(v2, t, '41790000101')), 'vonage-req-1', 'Vonage-Anfrage zurück');
  update private.tazkiya_verifications set created_at = now() - interval '11 minutes' where id = v2;
  perform tests.expect_error(format('select * from public.tazkiya_use_verification(%L, %L, %L)', v2, t, '41790000101'), 'code_expired', 'nach 10 Minuten abgelaufen');

  v2 := public.tazkiya_save_verification(t, '41790000101', null);
  perform public.tazkiya_finish_verification(v2);
  perform tests.expect_error(format('select * from public.tazkiya_use_verification(%L, %L, %L)', v2, t, '41790000101'), 'verification_invalid', 'nur einmal verwendbar');
  perform tests.expect_error(format('select public.tazkiya_save_verification(%L, %L, %L)', 'falsch', '41790000101', 'req-x'), 'invalid_invite', 'falscher Link');
  perform tests.expect_error(format('select public.tazkiya_save_verification(%L, %L, null)', 'falsch', '41790000101'), 'verification_invalid', 'falscher Link ohne SMS');

  -- Die App kommt an nichts davon heran
  perform tests.as_user(w);
  perform tests.expect_error('select public.tazkiya_is_test_phone(''x'')', 'permission denied', 'App: Testnummern');
  perform tests.expect_error(format('select public.tazkiya_save_verification(%L, %L, null)', t, '41790000101'), 'permission denied', 'App: Code anlegen');
  perform tests.expect_error(format('select * from public.tazkiya_use_verification(%L, %L, %L)', v, t, '41790000101'), 'permission denied', 'App: Code prüfen');
  perform tests.expect_error(format('select public.redeem_endorsement(%L, %L, %L, %L, %L, 6, %L, true, true)', t, '41790000101', 'A', 'B', 'study', txt), 'permission denied', 'App: Probelauf');
  execute 'reset role';
end $$;
