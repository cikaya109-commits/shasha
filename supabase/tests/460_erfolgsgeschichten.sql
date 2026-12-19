-- TEST: Erfolgsgeschichten: beide stimmen zu, Verwaltung prüft, Webseite nur mit beider Erlaubnis, Zurückziehen sofort
do $$
declare a  uuid := tests.complete_user('41791004601', 'male');
        b  uuid := tests.complete_user('41791004602', 'female');
        c  uuid := tests.complete_user('41791004603', 'female');
        d  uuid := tests.complete_user('41791004604', 'male');
        m  uuid;
        m2 uuid;
        sid uuid;
        v_before bigint;
        r jsonb;
        adm uuid := gen_random_uuid();
begin
  perform tests.as_admin();
  delete from private.success_stories;   -- vorhandene (Test-)Geschichten nur innerhalb dieses Tests ausblenden
  insert into private.admin_emails (email) values ('admin-story@example.com');
  insert into auth.users (id, email, email_confirmed_at, aud, role) values (adm, 'admin-story@example.com', now(), 'authenticated', 'authenticated');
  update public.profiles set first_name = 'Karim' where id = a;
  update public.profiles set first_name = 'Elif' where id = b;
  insert into public.push_tokens (user_id, token, platform, language) values
    (b, 'ExponentPushToken[storystory000002]', 'ios', 'de');
  m  := tests.make_match(a, b);
  m2 := tests.make_match(d, c);

  -- Fremde und Prüfungen
  perform tests.as_user(c);
  perform tests.expect_eq(public.start_success_story(m, repeat('Schön ', 10), null, null, 'initial', true)->>'error', 'not_available', 'Fremde: nein');
  perform tests.expect_error(format('select public.get_story_for_match(%L)', m), 'not_available', 'Fremde sehen nichts');
  perform tests.expect_error('select * from private.success_stories', 'permission denied', 'Tabelle direkt: nein');
  perform tests.as_user(a);
  perform tests.expect_eq(public.start_success_story(m, 'zu kurz', null, null, 'initial', true)->>'error', 'story_length', 'zu kurz');
  perform tests.expect_eq(public.start_success_story(m, 'Schreibt mir auf Instagram @karim_elif_2027 bitte', null, null, 'initial', true)->>'error', 'story_contact', 'keine Kontaktdaten');

  -- a schreibt → b bekommt Mitteilung
  v_before := (select count(*) from net.http_request_queue);
  r := public.start_success_story(m, '  Wir haben uns über shayra. kennengelernt und im Frühling geheiratet. Alhamdulillah!  ', 'Zürich', 'März 2027', 'initial', true);
  perform tests.expect_eq(r->>'ok', 'true', 'Geschichte gestartet');
  perform tests.expect_eq((select count(*) from net.http_request_queue) - v_before, 1::bigint, 'eine Mitteilung');
  perform tests.expect_eq(tests.last_push_body() ->> 'kind', 'story', 'Art story');
  perform tests.expect_eq(public.start_success_story(m, repeat('Noch eine ', 5), null, null, 'initial', true)->>'error', 'story_exists', 'nur eine pro Match');
  perform tests.expect_eq(public.get_story_for_match(m)->>'status', 'waiting', 'wartet auf Partnerin');
  perform tests.expect_eq((public.get_story_for_match(m)->>'mine')::boolean, true, 'a: meine');
  perform tests.expect_eq(public.get_story_for_match(m)->>'story', 'Wir haben uns über shayra. kennengelernt und im Frühling geheiratet. Alhamdulillah!', 'Text gesäubert');
  perform tests.expect_eq(public.answer_success_story(m, true, 'initial', true)->>'error', 'not_available', 'a kann nicht selbst zustimmen');
  perform tests.expect_eq((select count(*) from public.get_success_stories(false))::int, 0, 'noch nicht sichtbar');

  -- b stimmt zu mit Vorname, Webseite nein → Prüfung
  perform tests.as_user(b);
  perform tests.expect_eq((public.get_story_for_match(m)->>'mine')::boolean, false, 'b: nicht meine');
  perform tests.expect_eq(public.answer_success_story(m, true, 'first_name', false)->>'ok', 'true', 'b: Ja');
  perform tests.expect_eq(public.get_story_for_match(m)->>'status', 'review', 'in Prüfung');
  perform tests.expect_eq(public.get_story_for_match(m)->>'names', 'K. & Elif', 'Namen wie gewählt');
  perform tests.expect_eq((select count(*) from public.get_success_stories(false))::int, 0, 'vor Prüfung unsichtbar');
  perform tests.expect_error('select public.admin_success_stories()', 'admin_required', 'nur Verwaltung');
  perform tests.as_admin();
  sid := (select id from private.success_stories where match_id = m);
  perform tests.as_user(b);
  perform tests.expect_error(format('select public.admin_review_story(%L, true, null)', sid), 'admin_required', 'Mitglied darf nicht freigeben');

  -- Verwaltung kürzt und gibt frei
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform tests.expect_eq(jsonb_array_length(public.admin_success_stories()), 1, 'Verwaltung sieht 1');
  perform tests.expect_eq(public.admin_success_stories()->0->>'status', 'review', 'in Prüfung');
  perform tests.expect_eq(public.admin_review_story(sid, true, 'Kurz')->>'error', 'story_length', 'gekürzt zu kurz');
  perform tests.expect_eq(public.admin_review_story(sid, true, 'Über shayra. kennengelernt, im Frühling geheiratet.')->>'ok', 'true', 'freigegeben');
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from private.admin_actions where admin_id = adm and action = 'story_approve')::int, 1, 'im Protokoll');

  -- App zeigt sie, Webseite nicht (b hat Webseite nein gesagt)
  perform tests.as_user(c);
  perform tests.expect_eq((select count(*) from public.get_success_stories(false))::int, 1, 'App: sichtbar');
  perform tests.expect_eq((select story from public.get_success_stories(false)), 'Über shayra. kennengelernt, im Frühling geheiratet.', 'gekürzter Text');
  perform tests.expect_eq((select names from public.get_success_stories(false)), 'K. & Elif', 'Namen');
  perform tests.expect_eq((select count(*) from public.get_success_stories(true))::int, 0, 'Webseite: nein');
  perform tests.as_anon();
  perform tests.expect_error('select * from public.get_success_stories(true)', 'permission denied', 'Besucher: kein Zugriff');
  perform tests.expect_error('select public.start_success_story(gen_random_uuid(), ''x'', null, null, null, null)', 'permission denied', 'Besucher: kein Schreiben');

  -- Webseite nur, wenn beide erlauben
  perform tests.as_admin();
  update private.success_stories set b_public = true where id = sid;
  perform tests.as_user(c);
  perform tests.expect_eq((select count(*) from public.get_success_stories(true))::int, 1, 'Webseite: mit beider Erlaubnis');

  -- b zieht zurück → sofort weg, überall
  perform tests.as_user(b);
  perform tests.expect_eq(public.withdraw_success_story(m)->>'ok', 'true', 'zurückgezogen');
  perform tests.expect_eq(public.get_story_for_match(m)->>'status', 'withdrawn', 'Status zurückgezogen');
  perform tests.expect_eq((select count(*) from public.get_success_stories(false))::int, 0, 'App: weg');
  perform tests.expect_eq((select count(*) from public.get_success_stories(true))::int, 0, 'Webseite: weg');

  -- danach neu starten möglich; Nein, danke → nicht sichtbar
  perform tests.as_user(a);
  perform tests.expect_eq(public.start_success_story(m, repeat('Neue Geschichte ', 3), null, null, 'first_name', false)->>'ok', 'true', 'neu gestartet');
  perform tests.as_user(b);
  perform tests.expect_eq(public.answer_success_story(m, false, null, null)->>'accepted', 'false', 'Nein, danke');
  perform tests.expect_eq(public.get_story_for_match(m)->>'status', 'declined', 'abgelehnt');
  perform tests.expect_eq(public.answer_success_story(m, true, 'initial', true)->>'error', 'not_available', 'danach kein Ja mehr');

  -- Konto gelöscht: Geschichte bleibt ohne Personenbezug (Namen nur als Text)
  perform tests.as_user(d);
  perform tests.expect_eq(public.start_success_story(m2, repeat('Unsere Geschichte ', 3), null, null, 'initial', false)->>'ok', 'true', 'd startet');
  perform tests.as_admin();
  delete from public.profiles where id = c;
  perform tests.expect_eq((select b_id from private.success_stories where match_id is null or match_id = m2 limit 1), null::uuid, 'Verweis geleert');
  perform tests.as_admin();
end $$;
