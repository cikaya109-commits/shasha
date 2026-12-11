-- TEST: Anmelde-SMS: nur erlaubte Länder, gesperrte Nummern nicht, 5 pro Stunde, Tagesgrenze, nur der Server
do $$
declare i integer;
        u uuid := tests.new_user('41791110099');
begin
  -- App und Besucher dürfen die Prüfung nicht aufrufen und die Grenzen nicht lesen
  perform tests.as_anon();
  perform tests.expect_error('select public.sms_login_check(''41791110001'')', 'permission denied', 'Besucher: nein');
  perform tests.expect_eq((select count(*) from public.app_config where key like 'sms_login%'), 0::bigint, 'Grenzen unsichtbar');
  perform tests.as_user(u);
  perform tests.expect_error('select public.sms_login_check(''41791110001'')', 'permission denied', 'App: nein');
  perform tests.expect_error('select public.sms_login_undo(''41791110001'')', 'permission denied', 'App: rückgängig nein');
  perform tests.as_admin();
  execute 'set local role service_role';

  perform tests.expect_eq(public.sms_login_check('41791110001'), 'ok', 'Schweiz ok');
  perform tests.expect_eq(public.sms_login_check('+90 532 111 22 33'), 'ok', 'Türkei mit Plus und Leerzeichen ok');
  perform tests.expect_eq(public.sms_login_check('12025550123'), 'country', 'USA (noch) nicht');
  perform tests.expect_eq(public.sms_login_check('8613800138000'), 'country', 'nicht auf der Liste');
  perform tests.expect_eq(public.sms_login_check('abc'), 'invalid', 'keine Nummer');

  -- 5 pro Stunde und Nummer (Schweiz hat schon 1)
  for i in 2..5 loop perform tests.expect_eq(public.sms_login_check('41791110001'), 'ok', 'SMS ' || i); end loop;
  perform tests.expect_eq(public.sms_login_check('41791110001'), 'per_number', '6. SMS in der Stunde: nein');
  perform tests.expect_eq(public.sms_login_check('41791110002'), 'ok', 'andere Nummer weiter ok');
  -- misslungener Versand zählt nicht
  perform public.sms_login_undo('41791110001');
  perform tests.expect_eq(public.sms_login_check('41791110001'), 'ok', 'nach Fehler wieder frei');

  execute 'reset role';
  -- dauerhaft gesperrte Nummer (2 Sperren) bekommt keine SMS
  insert into private.phone_strikes (phone_hash, strikes) values (private.strike_hash('41791110003'), 2);
  insert into private.phone_strikes (phone_hash, strikes) values (private.strike_hash('41791110004'), 1);
  -- Tagesgrenze
  update public.app_config set value = to_jsonb((select count(*) from private.sms_login_log where created_at > now() - interval '1 day') + 1)
   where key = 'sms_login_daily_cap';
  execute 'set local role service_role';
  perform tests.expect_eq(public.sms_login_check('41791110003'), 'banned', 'gesperrte Nummer: keine SMS');
  perform tests.expect_eq(public.sms_login_check('41791110004'), 'ok', 'eine Sperre: noch SMS (letzte Chance)');
  perform tests.expect_eq(public.sms_login_check('41791110005'), 'daily_cap', 'Tagesgrenze erreicht');
  perform tests.as_admin();
  update public.app_config set value = '300' where key = 'sms_login_daily_cap';
  perform tests.expect_eq((select count(*) from private.sms_login_log where phone_hash ~ '^[0-9a-f]{64}$'), (select count(*) from private.sms_login_log), 'nur Fingerabdrücke gespeichert');
end $$;
