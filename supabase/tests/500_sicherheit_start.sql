-- TEST: Sicherheit vor dem Start: E-Mail-Konten nur für die Verwaltung, Telefon-Konten weiterhin möglich
do $$
begin
  -- E-Mail-Konto mit fremder Adresse wird abgelehnt
  perform tests.expect_error(
    $q$insert into auth.users (id, aud, role, email, instance_id) values (gen_random_uuid(), 'authenticated', 'authenticated', 'fremd@example.com', '00000000-0000-0000-0000-000000000000')$q$,
    'email_signup_not_allowed', 'fremde E-Mail: kein Konto');
  -- Telefon-Konto geht weiterhin (complete_user legt eines an)
  perform tests.complete_user('41791005001', 'female');

end $$;
