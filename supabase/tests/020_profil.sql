-- TEST: Neues Profil ist unvollständig und nennt alle Pflichtfelder
do $$
declare a uuid := tests.registered('41790000051', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_eq(
    (select to_jsonb(public.profile_missing_fields(p)) from public.profiles p where id = a),
    '["first_name","nationality","country","city","job","education","height_cm","marital_status","children","marriage_timing","relocate","languages","about","photos"]'::jsonb,
    'alle Pflichtfelder fehlen');
  perform tests.expect_eq((select to_jsonb(public.profile_is_complete(p)) from public.profiles p where id = a), 'false'::jsonb, 'nicht vollständig');
end $$;

-- TEST: Mit allen Pflichtfeldern ist das Profil vollständig (Gewicht, Bedeckung, Mahr bleiben freiwillig)
do $$
declare a uuid := tests.registered('41790000052', 'female');
begin
  perform tests.as_user(a);
  update public.profiles set first_name = 'Amina', nationality = 'CH', country = 'CH', city = 'Zürich', city_id = 2657896,
    job = 'Pflegefachfrau', education = 'Bachelor', height_cm = 165, marital_status = 'single', children = 0,
    marriage_timing = 'within_1_year', relocate = 'maybe', languages = array['de', 'ar'],
    about = 'Ich bin offen, herzlich und suche etwas Ernsthaftes.' where id = a;
  perform tests.expect_eq((select to_jsonb(public.profile_missing_fields(p)) from public.profiles p where id = a), '["photos"]'::jsonb, 'nur Foto fehlt');
  perform tests.as_admin();
  perform tests.add_photo(a);
  perform tests.as_user(a);
  perform tests.expect_eq((select to_jsonb(public.profile_is_complete(p)) from public.profiles p where id = a), 'true'::jsonb, 'vollständig');
  -- Leerzeichen zählen nicht als Vorname, zu kurzer Text nicht als «Über mich»
  update public.profiles set first_name = '   ', about = 'kurz' where id = a;
  perform tests.expect_eq((select to_jsonb(public.profile_missing_fields(p)) from public.profiles p where id = a), '["first_name","about"]'::jsonb, 'leer zählt nicht');
end $$;

-- TEST: Einkommen nur aus festen Stufen, Sprachen nur als gültige Kürzel ohne Doppelte
do $$
declare m uuid := tests.registered('41790000053', 'male');
begin
  perform tests.as_user(m);
  update public.profiles set income_range = '5k_8k', languages = array['de', 'tr', 'ckb'] where id = m;
  perform tests.expect_error(format($q$update public.profiles set income_range = 'viel' where id = %L$q$, m), 'profiles_income_range_values', 'freie Einkommensangabe');
  perform tests.expect_error(format($q$update public.profiles set languages = array['Deutsch'] where id = %L$q$, m), 'profiles_languages_codes', 'kein Kürzel');
  perform tests.expect_error(format($q$update public.profiles set languages = array['de', 'de'] where id = %L$q$, m), 'profiles_languages_codes', 'doppelt');
  perform tests.expect_error(format($q$update public.profiles set languages = array['a','b','c','d','e','f','g','h','i','j','k'] where id = %L$q$, m), 'check', 'mehr als 10');
end $$;

-- TEST: Grösse, Gewicht und Kinder nur in sinnvollen Grenzen
do $$
declare m uuid := tests.registered('41790000054', 'male');
begin
  perform tests.as_user(m);
  update public.profiles set height_cm = 180, weight_kg = null, children = 2 where id = m;
  perform tests.expect_error(format('update public.profiles set height_cm = 300 where id = %L', m), 'check', 'Grösse 300');
  perform tests.expect_error(format('update public.profiles set weight_kg = 10 where id = %L', m), 'check', 'Gewicht 10');
  perform tests.expect_error(format('update public.profiles set children = -1 where id = %L', m), 'check', 'Kinder -1');
end $$;

-- TEST: Besucher ohne Anmeldung können die Pflichtfeld-Prüfung nicht aufrufen
do $$
begin
  perform tests.as_anon();
  perform tests.expect_error('select public.profile_missing_fields(null::public.profiles)', 'permission denied', 'anon gesperrt');
end $$;
