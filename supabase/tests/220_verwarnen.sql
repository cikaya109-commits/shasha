-- TEST: Verwarnen: nur Verwaltung mit Code, Person sieht und bestätigt, zählt nicht für die Nummern-Sperre
do $$
declare adm uuid := gen_random_uuid();
        w   uuid := tests.complete_user('41791008001', 'female');
        m   uuid := tests.complete_user('41791008002', 'male', date '1993-03-03');
        rep uuid;
        wid uuid;
        d   jsonb;
begin
  perform tests.as_admin();
  insert into private.admin_emails (email) values ('admin-warn@example.com');
  insert into auth.users (id, email, email_confirmed_at, aud, role) values (adm, 'admin-warn@example.com', now(), 'authenticated', 'authenticated');
  insert into public.reports (reporter_id, reported_id, reason) values (w, m, 'fake') returning id into rep;

  -- App-Konto darf nicht verwarnen
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.admin_warn(%L, ''rude'')', m), 'admin_required', 'App-Konto: kann nicht verwarnen');
  perform tests.expect_error('select * from private.user_warnings', 'permission denied', 'Liste nicht direkt lesbar');
  perform tests.as_anon();
  perform tests.expect_error('select public.my_open_warning()', 'permission denied', 'Besucher: nichts');

  -- Verwaltung ohne zweiten Schritt: nein
  perform tests.as_admin();
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  perform tests.expect_error(format('select public.admin_warn(%L, ''rude'')', m), 'mfa_required', 'ohne Code: nein');

  -- mit zweitem Schritt
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform tests.expect_error(format('select public.admin_warn(%L, ''other'')', m), 'note_required', '«Sonstiges» braucht einen Satz');
  perform tests.expect_error(format('select public.admin_warn(%L, ''xyz'')', m), 'invalid_reason', 'unbekannter Grund');
  perform tests.expect_error(format('select public.admin_warn(%L, ''rude'', %L)', m, repeat('x', 301)), 'note_too_long', 'Satz zu lang');
  perform tests.expect_error(format('select public.admin_warn(%L, ''rude'', null, %L)', w, rep), 'not_found', 'Meldung gehört zu jemand anderem');
  d := public.admin_warn(m, 'messages', '  Bitte respektvoll schreiben.  ', rep);
  perform tests.expect_eq((d->>'warnings')::int, 1, 'Anzahl Verwarnungen');
  perform tests.expect_eq((d->>'warnings_unseen')::int, 1, 'noch nicht gesehen');
  perform tests.expect_eq((d->>'strikes')::int, 0, 'zählt nicht für die Nummern-Sperre');
  perform public.admin_warn(m, 'rude');
  perform tests.expect_eq(jsonb_array_length(public.admin_profile(m)->'warning_list'), 2, 'Liste im Profil');

  -- andere Person sieht nichts davon
  perform tests.as_admin();
  perform tests.as_user(w);
  perform tests.expect_eq(public.my_open_warning(), null::jsonb, 'andere Person: keine Verwarnung');

  -- betroffene Person: älteste zuerst, ohne Melder und ohne Admin
  perform tests.as_user(m);
  d := public.my_open_warning();
  perform tests.expect_eq(d->>'reason', 'messages', 'älteste zuerst');
  perform tests.expect_eq(d->>'note', 'Bitte respektvoll schreiben.', 'Satz ohne Leerzeichen');
  perform tests.expect_eq(d::text like '%' || w::text || '%' or d::text like '%' || adm::text || '%', false, 'nicht wer gemeldet/verwarnt hat');
  wid := (d->>'id')::uuid;
  perform tests.as_user(w);
  perform tests.expect_eq(public.acknowledge_warning(wid), false, 'fremde Verwarnung bestätigen: nein');
  perform tests.as_user(m);
  perform tests.expect_eq(public.acknowledge_warning(wid), true, 'bestätigt');
  perform tests.expect_eq(public.acknowledge_warning(wid), false, 'nur einmal');
  perform tests.expect_eq(public.my_open_warning()->>'reason', 'rude', 'dann die nächste');
  perform public.acknowledge_warning((public.my_open_warning()->>'id')::uuid);
  perform tests.expect_eq(public.my_open_warning(), null::jsonb, 'alle bestätigt');
  perform tests.expect_eq(jsonb_array_length(public.export_my_data()->'warnings_received'), 2, 'im Daten-Export');
  perform tests.as_admin();
  perform tests.expect_eq((private.admin_person(m)->>'warnings_unseen')::int, 0, 'Verwaltung sieht: bestätigt');
  perform tests.expect_eq((select status from public.reports where id = rep), 'reviewed', 'Meldung erledigt');
  perform tests.expect_eq((select count(*) from private.admin_actions where action = 'warn' and target_id = m), 2::bigint, 'im Protokoll');
end $$;
