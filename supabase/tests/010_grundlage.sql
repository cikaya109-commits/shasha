-- Sicherheitstests Etappe 2.1. Jeder Abschnitt «-- TEST:» läuft einzeln
-- in einer eigenen Transaktion und wird danach zurückgedreht.

-- TEST: Jede Tabelle im öffentlichen Bereich hat Zugriffsregeln (RLS) aktiv
do $$
declare v_missing text;
begin
  select string_agg(c.relname, ', ') into v_missing
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
  if v_missing is not null then
    raise exception 'TEST FEHLGESCHLAGEN: Tabellen ohne RLS: %', v_missing;
  end if;
end $$;

-- TEST: Registrierung mit 18 Jahren klappt (genau am Geburtstag)
do $$
declare v_id uuid := tests.new_user('41790000901');
begin
  perform tests.as_user(v_id);
  perform public.complete_registration('female', (current_date - interval '18 years')::date,
          array['terms', 'privacy', 'faith_data']::public.consent_kind[]);
  perform tests.expect_eq((select count(*) from public.profiles where id = v_id), 1::bigint, 'Profil angelegt');
  perform tests.expect_eq((select count(*) from public.consents where user_id = v_id), 3::bigint, '3 Zustimmungen gespeichert');
  perform tests.expect_eq((select phone from public.private_details where user_id = v_id), '41790000901', 'Telefon in privaten Angaben');
end $$;

-- TEST: Registrierung mit 17 Jahren wird abgelehnt (ein Tag vor dem 18. Geburtstag)
do $$
declare v_id uuid := tests.new_user('41790000902');
begin
  perform tests.as_user(v_id);
  perform tests.expect_error(
    format($q$select public.complete_registration('male', %L::date, array['terms','privacy','faith_data']::public.consent_kind[])$q$,
           (current_date - interval '18 years' + interval '1 day')::date),
    'under_18', '17-Jährige dürfen sich nicht registrieren');
end $$;

-- TEST: Auch direkt in der Datenbank ist kein Profil unter 18 möglich
do $$
declare v_id uuid := tests.new_user('41790000903');
begin
  perform tests.expect_error(
    format($q$insert into public.profiles (id, gender, birthdate) values (%L, 'male', current_date - interval '10 years')$q$, v_id),
    'profiles_adult', 'Datenbank-Regel Altersgrenze');
end $$;

-- TEST: Ohne bestätigte Telefonnummer keine Registrierung
do $$
declare v_id uuid := tests.new_user('41790000904', false);
begin
  perform tests.as_user(v_id);
  perform tests.expect_error(
    $q$select public.complete_registration('male', '1995-01-01', array['terms','privacy','faith_data']::public.consent_kind[])$q$,
    'phone_not_confirmed', 'Telefon muss bestätigt sein');
end $$;

-- TEST: Ohne Zustimmung zu den Glaubensangaben keine Registrierung
do $$
declare v_id uuid := tests.new_user('41790000005');
begin
  perform tests.as_user(v_id);
  perform tests.expect_error(
    $q$select public.complete_registration('male', '1995-01-01', array['terms','privacy']::public.consent_kind[])$q$,
    'consents_missing', 'Alle drei Zustimmungen nötig');
end $$;

-- TEST: Zweimal registrieren geht nicht
do $$
declare v_id uuid := tests.registered('41790000006', 'male');
begin
  perform tests.as_user(v_id);
  perform tests.expect_error(
    $q$select public.complete_registration('female', '1995-01-01', array['terms','privacy','faith_data']::public.consent_kind[])$q$,
    'already_registered', 'Keine zweite Registrierung (z. B. mit anderem Geschlecht)');
end $$;

-- TEST: Nicht angemeldete Besucher können sich nicht registrieren
do $$
begin
  perform tests.as_anon();
  perform tests.expect_error(
    $q$select public.complete_registration('male', '1995-01-01', array['terms','privacy','faith_data']::public.consent_kind[])$q$,
    'permission denied', 'Registrierung nur mit Login');
end $$;

-- TEST: A sieht das eigene Profil, aber NICHT das Profil von B
do $$
declare a uuid := tests.registered('41790000011', 'female');
        b uuid := tests.registered('41790000012', 'male');
begin
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from public.profiles where id = a), 1::bigint, 'A sieht sich selbst');
  perform tests.expect_eq((select count(*) from public.profiles where id = b), 0::bigint, 'A sieht B nicht direkt');
  perform tests.expect_eq((select count(*) from public.profiles), 1::bigint, 'A sieht insgesamt nur 1 Profil');
end $$;

-- TEST: A kann Telefon und Mahr von B NICHT lesen
do $$
declare a uuid := tests.registered('41790000013', 'male');
        b uuid := tests.registered('41790000014', 'female');
begin
  update public.private_details set mahr_note = 'privat' where user_id = b;
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from public.private_details where user_id = b), 0::bigint, 'B-Privatdaten unsichtbar');
  perform tests.expect_eq((select count(*) from public.consents where user_id = b), 0::bigint, 'B-Zustimmungen unsichtbar');
end $$;

-- TEST: Nicht angemeldete Besucher sehen keine Profile und keine privaten Daten
do $$
declare a uuid := tests.registered('41790000015', 'male');
begin
  perform tests.as_anon();
  perform tests.expect_error('select * from public.profiles', 'permission denied', 'Profile für Besucher gesperrt');
  perform tests.expect_error('select * from public.private_details', 'permission denied', 'Privatdaten für Besucher gesperrt');
end $$;

-- TEST: Niemand kann sich selbst Gold, Verifizierung, Ghost oder einen Markt geben
do $$
declare a uuid := tests.registered('41790000021', 'male');
begin
  perform tests.as_user(a);
  perform tests.expect_error(format('update public.profiles set is_gold = true where id = %L', a), 'permission denied', 'is_gold gesperrt');
  perform tests.expect_error(format('update public.profiles set verified_level = 3 where id = %L', a), 'permission denied', 'verified_level gesperrt');
  perform tests.expect_error(format('update public.profiles set is_ghost = true where id = %L', a), 'permission denied', 'is_ghost gesperrt');
  perform tests.expect_error(format($q$update public.profiles set market = 'CH' where id = %L$q$, a), 'permission denied', 'market gesperrt');
end $$;

-- TEST: Geschlecht und Geburtsdatum sind nach der Registrierung nicht änderbar
do $$
declare a uuid := tests.registered('41790000022', 'male');
begin
  perform tests.as_user(a);
  perform tests.expect_error(format($q$update public.profiles set gender = 'female' where id = %L$q$, a), 'permission denied', 'gender gesperrt');
  perform tests.expect_error(format($q$update public.profiles set birthdate = '2000-01-01' where id = %L$q$, a), 'permission denied', 'birthdate gesperrt');
end $$;

-- TEST: Die Telefonnummer kann man nicht selbst überschreiben
do $$
declare a uuid := tests.registered('41790000023', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_error(format($q$update public.private_details set phone = '000' where user_id = %L$q$, a), 'permission denied', 'phone gesperrt');
end $$;

-- TEST: A kann das eigene Profil ändern, das von B aber nicht
do $$
declare a uuid := tests.registered('41790000024', 'female');
        b uuid := tests.registered('41790000025', 'male');
begin
  perform tests.as_user(a);
  update public.profiles set first_name = 'Amina' where id = a;
  update public.profiles set first_name = 'Gehackt' where id = b;
  perform tests.as_admin();
  perform tests.expect_eq((select first_name from public.profiles where id = a), 'Amina', 'eigenes Profil geändert');
  perform tests.expect_eq((select first_name from public.profiles where id = b), null::text, 'fremdes Profil unverändert');
end $$;

-- TEST: Kopftuch/Niqab nur bei Frauen, Einkommen nur bei Männern, Mahr nur bei Frauen
do $$
declare w uuid := tests.registered('41790000031', 'female');
        m uuid := tests.registered('41790000032', 'male');
begin
  perform tests.as_user(m);
  perform tests.expect_error(format($q$update public.profiles set cover = 'hijab' where id = %L$q$, m), 'profiles_cover_only_women', 'cover nur Frauen');
  perform tests.expect_error(format($q$update public.private_details set mahr_note = 'x' where user_id = %L$q$, m), 'mahr_only_women', 'Mahr nur Frauen');
  perform tests.as_user(w);
  perform tests.expect_error(format($q$update public.profiles set income_range = '3k_5k' where id = %L$q$, w), 'profiles_income_only_men', 'Einkommen nur Männer');
  update public.profiles set cover = 'niqab' where id = w;
  update public.private_details set mahr_note = 'privat' where user_id = w;
end $$;

-- TEST: Texte «Über mich» und «Idealer Partner» höchstens 500 Zeichen
do $$
declare a uuid := tests.registered('41790000033', 'female');
begin
  perform tests.as_user(a);
  update public.profiles set about = repeat('a', 500) where id = a;
  perform tests.expect_error(format($q$update public.profiles set about = repeat('a', 501) where id = %L$q$, a), 'check', 'about > 500');
  perform tests.expect_error(format($q$update public.profiles set ideal_partner = repeat('a', 501) where id = %L$q$, a), 'check', 'ideal_partner > 500');
end $$;

-- TEST: Einstellungen sind für alle lesbar, aber für niemanden änderbar
do $$
declare a uuid := tests.registered('41790000041', 'male');
begin
  perform tests.as_anon();
  perform tests.expect_eq((select value from public.app_config where key = 'daily_free'), '10'::jsonb, 'daily_free = 10');
  perform tests.expect_error($q$update public.app_config set value = '99' where key = 'daily_free'$q$, 'permission denied', 'Besucher ändern nichts');
  perform tests.as_user(a);
  perform tests.expect_eq((select value from public.app_config where key = 'max_active_conversations'), '3'::jsonb, 'Fokus-Regel = 3');
  perform tests.expect_error($q$update public.app_config set value = '99' where key = 'daily_free'$q$, 'permission denied', 'Nutzer ändern nichts');
  perform tests.expect_error($q$insert into public.app_config values ('x', '1')$q$, 'permission denied', 'Nutzer fügen nichts hinzu');
end $$;

-- TEST: Profile und private Angaben kann man nicht direkt anlegen oder löschen
do $$
declare a uuid := tests.registered('41790000042', 'male');
        x uuid := tests.new_user('41790000043');
begin
  perform tests.as_user(x);
  perform tests.expect_error(format($q$insert into public.profiles (id, gender, birthdate) values (%L, 'male', '1990-01-01')$q$, x), 'permission denied', 'kein direktes Anlegen');
  perform tests.as_user(a);
  perform tests.expect_error(format('delete from public.profiles where id = %L', a), 'permission denied', 'kein direktes Löschen');
end $$;
