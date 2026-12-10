-- TEST: Verwaltung: nur erlaubte E-Mail, nur mit zweitem Schritt, App-Konten kommen nicht hinein
do $$
declare adm uuid := gen_random_uuid();
        w   uuid := tests.complete_user('41791006001', 'female');
begin
  -- fremde E-Mail-Konten werden abgelehnt
  perform tests.expect_error($q$insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'fremd@example.com', 'authenticated', 'authenticated')$q$,
                             'email_signup_not_allowed', 'fremde E-Mail: kein Konto');
  -- erlaubte E-Mail
  insert into private.admin_emails (email) values ('admin-test@example.com');
  insert into auth.users (id, email, email_confirmed_at, aud, role) values (adm, 'Admin-Test@example.com', now(), 'authenticated', 'authenticated');
  -- ein Telefon-Konto darf sich keine fremde E-Mail setzen
  perform tests.expect_error(format($q$update auth.users set email = 'x@example.com' where id = %L$q$, w), 'email_signup_not_allowed', 'E-Mail nachträglich: abgelehnt');

  -- ohne zweiten Schritt (aal1): nichts
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  perform tests.expect_eq(public.admin_whoami(), true, 'Admin erkannt');
  perform tests.expect_error('select public.admin_reports()', 'mfa_required', 'ohne Code: keine Meldungen');
  perform tests.expect_error('select public.admin_search(''Test'')', 'mfa_required', 'ohne Code: keine Suche');

  -- normales App-Konto, selbst mit aal2: nichts
  perform set_config('request.jwt.claims', json_build_object('sub', w, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform tests.expect_eq(public.admin_whoami(), false, 'App-Konto ist kein Admin');
  perform tests.expect_error('select public.admin_reports()', 'admin_required', 'App-Konto: keine Meldungen');
  perform tests.expect_error(format('select public.admin_set_status(%L, ''ban'')', w), 'admin_required', 'App-Konto: kann nicht sperren');
  perform tests.expect_error(format('select * from public.admin_photo_paths(array[%L]::uuid[])', gen_random_uuid()), 'admin_required', 'App-Konto: keine Foto-Pfade');
  perform tests.expect_error('select * from private.admin_actions', 'permission denied', 'Protokoll nicht direkt lesbar');
  perform tests.expect_error('select * from private.admin_emails', 'permission denied', 'Admin-Liste nicht lesbar');
  perform tests.as_anon();
  perform tests.expect_error('select public.admin_whoami()', 'permission denied', 'Besucher: nichts');
  perform tests.as_admin();
end $$;

-- TEST: Verwaltung: Meldungen bearbeiten, sperren zählt, Fotos prüfen, Chat nur bei Meldung, Protokoll
do $$
declare adm uuid := gen_random_uuid();
        w   uuid := tests.complete_user('41791006101', 'female');
        m   uuid := tests.complete_user('41791006102', 'male', date '1993-03-03');
        m2  uuid := tests.complete_user('41791006103', 'male', date '1993-03-03');
        mid uuid;
        rep uuid;
        rep2 uuid;
        ph  uuid;
        v   jsonb;
begin
  insert into private.admin_emails (email) values ('admin-test2@example.com');
  insert into auth.users (id, email, email_confirmed_at, aud, role) values (adm, 'admin-test2@example.com', now(), 'authenticated', 'authenticated');
  mid := tests.make_match(w, m);
  perform tests.as_user(m);
  perform public.send_message(mid, 'Hallo, wie geht es dir?');
  perform tests.as_admin();
  insert into public.reports (reporter_id, reported_id, reason, note, match_id) values (w, m, 'harassment', 'unhöflich', mid) returning id into rep;
  insert into public.reports (reporter_id, reported_id, reason) values (w, m2, 'fake') returning id into rep2;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;

  v := public.admin_reports();
  perform tests.expect_eq(jsonb_array_length(v) >= 2, true, 'offene Meldungen sichtbar');
  perform tests.expect_eq((select count(*) from jsonb_array_elements(v) e where e->'reported'->>'phone' = '41791006102')::int, 1, 'Meldung mit Person und Nummer');
  perform tests.expect_eq(jsonb_array_length(public.admin_chat(rep)), 1, 'Chat der Meldung lesbar');
  perform tests.expect_eq(jsonb_array_length(public.admin_chat(rep2)), 0, 'ohne Chat-Bezug: kein Chat');
  perform tests.expect_eq(jsonb_array_length(public.admin_search('41 79 100 61 02')), 1, 'Suche nach Nummer');

  -- kein Verstoss
  perform public.admin_resolve_report(rep2, 'dismiss', null);
  -- sperren
  perform public.admin_resolve_report(rep, 'ban', 'Belästigung');
  perform tests.as_admin();
  perform tests.expect_eq((select status from public.reports where id = rep2), 'dismissed', 'Meldung verworfen');
  perform tests.expect_eq((select status from public.reports where id = rep), 'reviewed', 'Meldung erledigt');
  perform tests.expect_eq((select account_status from public.profiles where id = m), 'banned', 'gesperrt');
  perform tests.expect_eq(private.phone_strike_count('41791006102'), 1, 'Sperre zählt für die Nummern-Regel');
  perform tests.expect_eq(m = any(tests.suggested(w)), false, 'gesperrt: unsichtbar');

  -- Foto-Grenzfall prüfen
  insert into public.photos (user_id, path_full, path_blur, position, moderation_status, moderation_reason)
    values (m2, m2::text || '/x.jpg', m2::text || '/x.jpg', 1, 'pending', 'review') returning id into ph;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  perform tests.expect_eq((select count(*) from jsonb_array_elements(public.admin_photo_queue()) e where e->>'id' = ph::text)::int, 1, 'Grenzfall in der Warteschlange');
  perform tests.expect_eq((select count(*) from public.admin_photo_paths(array[ph])), 1::bigint, 'Pfad für scharfes Foto');
  perform public.admin_photo_decide(ph, false);

  -- entsperren, pausieren, Löschung einleiten
  perform public.admin_set_status(m, 'unban');
  perform public.admin_set_status(m2, 'pause');
  perform public.admin_set_status(w, 'delete', 'per E-Mail, Nummer bestätigt');
  perform tests.expect_eq(jsonb_array_length(public.admin_actions_log(50)) >= 7, true, 'alles im Protokoll');
  perform tests.as_admin();
  perform tests.expect_eq((select moderation_status::text from public.photos where id = ph), 'rejected', 'Foto abgelehnt');
  perform tests.expect_eq(private.phone_strike_count('41791006102'), 0, 'Entsperren zählt zurück');
  perform tests.expect_eq((select review_paused_at is not null from public.profiles where id = m2), true, 'pausiert');
  perform tests.expect_eq((select deletion_requested_at is not null from public.profiles where id = w), true, 'Löschung eingeleitet');
  perform tests.expect_eq((select count(*) from public.matches where id = mid), 0::bigint, 'Löschung: Chats weg');
end $$;
