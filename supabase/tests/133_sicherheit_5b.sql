-- TEST: Sicherheit 5b: Testnummern unsichtbar und nur bei Testkonten; SMS nur in freigegebene Länder; Tagesgrenze
do $$
declare w  uuid := tests.complete_user('41791001801', 'female');
        x  uuid := tests.complete_user('41791001802', 'female');
        t  text; tx text;
begin
  update public.profiles set is_tester = true where id = x;
  perform tests.as_user(w);
  select token into t from public.create_endorsement_invite('Nachbarin');
  perform tests.as_user(x);
  select token into tx from public.create_endorsement_invite('Lehrer');

  -- Für die App (und Fremde) unsichtbar
  perform tests.expect_eq((select count(*) from public.app_config
                            where key in ('tazkiya_test_phones', 'tazkiya_sms_prefixes', 'tazkiya_sms_daily_cap', 'tester_phones')), 0::bigint, 'interne Einstellungen unsichtbar');
  perform tests.expect_eq((select count(*) from public.app_config where key = 'tazkiya_max_invites'), 1::bigint, 'öffentliche Einstellungen lesbar');
  perform tests.expect_error(format('select public.tazkiya_sms_check(%L, %L)', t, '41791234567'), 'permission denied', 'App: Prüfung nur Server');
  execute 'set local role anon';
  perform tests.expect_eq((select count(*) from public.app_config where key = 'tazkiya_test_phones'), 0::bigint, 'Fremde: Testnummern unsichtbar');
  execute 'reset role';

  -- Testnummer: normales Konto → echte SMS nötig; Testkonto → Testcode
  perform tests.expect_eq(public.tazkiya_sms_check(t, '41790000101'), 'sms', 'normales Konto: Testnummer zählt nicht');
  perform tests.expect_error(format('select public.tazkiya_save_verification(%L, %L, null)', t, '41790000101'), 'verification_invalid', 'ohne SMS nur bei Testkonten');
  perform tests.expect_eq(public.tazkiya_sms_check(tx, '+41 79 000 01 01'), 'test', 'Testkonto: Testcode');
  perform tests.expect_eq(public.tazkiya_save_verification(tx, '41790000101', null) is not null, true, 'Testkonto: gespeichert');

  -- Länder
  perform tests.expect_eq(public.tazkiya_sms_check(t, '+49 151 2345678'), 'sms', 'Deutschland erlaubt');
  perform tests.expect_eq(public.tazkiya_sms_check(t, '0090 532 123 45 67'), 'sms', 'Türkei mit 00 erlaubt');
  perform tests.expect_error(format('select public.tazkiya_sms_check(%L, %L)', t, '+881 6 1234 5678'), 'country_not_supported', 'Satellitentelefon nicht erlaubt');
  perform tests.expect_error(format('select public.tazkiya_sms_check(%L, %L)', t, '+7 912 345 67 89'), 'country_not_supported', 'Russland nicht in der Liste');

  -- Tagesgrenze für alle zusammen
  -- Grenze = heutige echte SMS + 2
  update public.app_config
     set value = to_jsonb((select count(*) from private.tazkiya_verifications
                            where request_id is not null and created_at > now() - interval '24 hours') + 2)
   where key = 'tazkiya_sms_daily_cap';
  perform public.tazkiya_save_verification(t, '41791234501', 'req-1');
  perform tests.expect_eq(public.tazkiya_sms_check(t, '41791234502'), 'sms', 'unter der Grenze');
  perform public.tazkiya_save_verification(t, '41791234502', 'req-2');
  perform tests.expect_error(format('select public.tazkiya_sms_check(%L, %L)', t, '41791234503'), 'sms_paused', 'Tagesgrenze erreicht');
  perform tests.expect_eq(public.tazkiya_sms_check(tx, '41790000102'), 'test', 'Testcode auch bei Grenze');
end $$;
