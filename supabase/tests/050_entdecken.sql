-- TEST: Entdecken: Frau sieht vollständigen Mann, aber keine Frau, keine unvollständigen, keine Unbestätigten
do $$
declare w  uuid := tests.complete_user('41791000001', 'female');
        m1 uuid := tests.complete_user('41791000002', 'male');
        w2 uuid := tests.complete_user('41791000003', 'female');
        m2 uuid := tests.registered('41791000004', 'male');             -- unvollständig
        m3 uuid := tests.complete_user('41791000005', 'male');
        m4 uuid := tests.complete_user('41791000006', 'male');
begin
  update auth.users set phone_confirmed_at = null where id = m3;        -- Telefon nicht bestätigt
  delete from public.photos where user_id = m4;                         -- kein Foto mehr
  perform tests.expect_eq(tests.suggested(w), array[m1], 'nur der vollständige Mann');
end $$;

-- TEST: Entdecken: pausierte, gesperrte und Ghost-Konten sind unsichtbar; Ghost sichtbar nach eigenem Interesse
do $$
declare w  uuid := tests.complete_user('41791000011', 'female');
        m1 uuid := tests.complete_user('41791000012', 'male');
        m2 uuid := tests.complete_user('41791000013', 'male');
        m3 uuid := tests.complete_user('41791000014', 'male');
begin
  update public.profiles set is_paused = true where id = m1;
  update public.profiles set account_status = 'banned' where id = m2;
  update public.profiles set is_ghost = true where id = m3;
  perform tests.expect_eq(tests.suggested(w), '{}'::uuid[], 'niemand sichtbar');
  delete from public.daily_suggestions;
  insert into public.likes (from_id, to_id, action) values (m3, w, 'interest');
  perform tests.expect_eq(tests.suggested(w), array[m3], 'Ghost zeigte Interesse → sichtbar');
end $$;

-- TEST: Entdecken: unter 18 nie sichtbar (auch wenn das Profil sonst stimmt)
do $$
declare w uuid := tests.complete_user('41791000021', 'female');
        m uuid := tests.complete_user('41791000022', 'male');
begin
  -- Datenbank-Regel verhindert das schon beim Speichern; hier doppelt abgesichert
  perform tests.expect_error(format('update public.profiles set birthdate = current_date - 1000 where id = %L', m),
                             'profiles_adult', 'Geburtsdatum unter 18');
  perform tests.expect_eq(tests.suggested(w), array[m], 'volljähriger Mann sichtbar');
end $$;

-- TEST: Entdecken: Blockierung wirkt in beide Richtungen
do $$
declare w  uuid := tests.complete_user('41791000031', 'female');
        m1 uuid := tests.complete_user('41791000032', 'male');
        m2 uuid := tests.complete_user('41791000033', 'male');
        m3 uuid := tests.complete_user('41791000034', 'male');
begin
  insert into public.blocks (blocker_id, blocked_id) values (w, m1), (m2, w);
  perform tests.expect_eq(tests.suggested(w), array[m3], 'Blockierte und wer mich blockiert fehlen');
  perform tests.expect_eq(tests.suggested(m2), '{}'::uuid[], 'auch umgekehrt');
end $$;

-- TEST: Entdecken: Dealbreaker schliesst in beide Richtungen aus
do $$
declare w  uuid := tests.complete_user('41791000041', 'female');
        m1 uuid := tests.complete_user('41791000042', 'male');
        m2 uuid := tests.complete_user('41791000043', 'male');
begin
  -- Frau: Frage 1 Dealbreaker, akzeptiert nur Antwort 0
  perform tests.answer(w, 1::smallint, 0::smallint, '{0}', 'dealbreaker');
  perform tests.answer(m1, 1::smallint, 2::smallint, '{0,1,2,3}', 'low');   -- passt nicht → aus
  perform tests.answer(m2, 1::smallint, 0::smallint, '{0,1,2,3}', 'low');   -- passt
  perform tests.expect_eq(tests.suggested(w), array[m2], 'Frau sieht m1 nicht');
  perform tests.expect_eq(tests.suggested(m1), '{}'::uuid[], 'm1 sieht die Frau auch nicht');
end $$;

-- TEST: Entdecken: Tageslimit 5 gratis, 25 mit Gold, und die Auswahl bleibt am selben Tag gleich
do $$
declare w uuid := tests.complete_user('41791000051', 'female');
        first_set uuid[];
begin
  for i in 1..7 loop
    perform tests.complete_user('417910001' || lpad(i::text, 2, '0'), 'male');
  end loop;
  first_set := tests.suggested(w);
  perform tests.expect_eq(cardinality(first_set), 5, 'gratis: 5');
  perform tests.expect_eq(tests.suggested(w), first_set, 'zweiter Aufruf: gleiche 5');
  update public.profiles set is_gold = true where id = w;
  perform tests.expect_eq(cardinality(tests.suggested(w)), 7, 'Gold: alle 7 (bis 25)');
  perform tests.expect_eq((tests.suggested(w))[1:5], first_set, 'die ersten 5 bleiben');
end $$;

-- TEST: Entdecken: bewertete Profile bleiben am Tag in der Liste, aber keine neuen kommen nach
do $$
declare w uuid := tests.complete_user('41791000061', 'female');
        m1 uuid := tests.complete_user('41791000062', 'male');
        m2 uuid := tests.complete_user('41791000063', 'male');
        r record;
begin
  update public.app_config set value = '1' where key = 'daily_free';
  perform tests.as_user(w);
  select * into r from public.get_daily_suggestions();
  perform public.skip_profile(r.id);
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions()), 1::bigint, 'weiterhin 1 Karte');
  perform tests.expect_eq((select my_action from public.get_daily_suggestions()), 'pass'::public.like_action, 'als übersprungen markiert');
end $$;

-- TEST: Entdecken: in den letzten 30 Tagen bewertet → nicht nochmals; danach wieder
do $$
declare w uuid := tests.complete_user('41791000071', 'female');
        m uuid := tests.complete_user('41791000072', 'male');
begin
  insert into public.likes (from_id, to_id, action, created_at) values (w, m, 'pass', now() - interval '29 days');
  perform tests.expect_eq(tests.suggested(w), '{}'::uuid[], 'vor 29 Tagen übersprungen');
  update public.likes set created_at = now() - interval '31 days' where from_id = w;
  perform tests.expect_eq(tests.suggested(w), array[m], 'nach 31 Tagen wieder');
end $$;

-- TEST: Entdecken: neue Auswahl erst am nächsten Tag
do $$
declare w uuid := tests.complete_user('41791000081', 'female');
        m1 uuid := tests.complete_user('41791000082', 'male');
        m2 uuid := tests.complete_user('41791000083', 'male');
begin
  update public.app_config set value = '1' where key = 'daily_free';
  perform tests.expect_eq(cardinality(tests.suggested(w)), 1, 'heute 1');
  insert into public.likes (from_id, to_id, action)
    select w, suggested_id, 'pass' from public.daily_suggestions where user_id = w;
  perform tests.expect_eq(cardinality(tests.suggested(w)), 1, 'heute bleibt es 1 (bewertet)');
  update public.daily_suggestions set day = day - 1, created_at = created_at - interval '1 day' where user_id = w;
  update public.likes set created_at = created_at - interval '1 day' where from_id = w;
  perform tests.expect_eq(cardinality(tests.suggested(w)), 1, 'nächster Tag: neue Karte');
  perform tests.expect_eq((select count(distinct suggested_id) from public.daily_suggestions where user_id = w), 2::bigint, 'andere Person als gestern');
end $$;

-- TEST: Entdecken: höchste Werte-Übereinstimmung zuerst
do $$
declare w  uuid := tests.complete_user('41791000091', 'female');
        lo uuid := tests.complete_user('41791000092', 'male');
        hi uuid := tests.complete_user('41791000093', 'male');
begin
  for q in 1..5 loop
    perform tests.answer(w,  q::smallint, 0::smallint, '{0}', 'very_important');
    perform tests.answer(hi, q::smallint, 0::smallint, '{0}', 'very_important');   -- 100 %
    perform tests.answer(lo, q::smallint, 1::smallint, '{1}', 'very_important');   -- 0 %
  end loop;
  perform tests.expect_eq(tests.suggested(w), array[hi, lo], '100 % vor 0 %');
end $$;

-- TEST: Entdecken: Karte zeigt Alter, Prozent und Themen, aber nie Geburtsdatum
do $$
declare w uuid := tests.complete_user('41791000101', 'female');
        m uuid := tests.complete_user('41791000102', 'male', (current_date - interval '30 years')::date - 1);
        r record;
        cols text[];
begin
  perform tests.as_user(w);
  select * into r from public.get_daily_suggestions();
  perform tests.expect_eq(r.age, 30, 'Alter 30');
  perform tests.expect_eq(r.percent, null::integer, 'ohne Fragebogen kein Prozentwert');
  perform tests.as_admin();
  select array_agg(lower(a)) into cols
    from unnest((select proargnames from pg_proc where proname = 'get_daily_suggestions')) a;
  -- is_gold ist seit dem Gold-Abzeichen (18.12.) bewusst sichtbar
  perform tests.expect_eq(cols && array['birthdate', 'phone', 'mahr_note', 'is_ghost'], false, 'keine geschützten Felder');
end $$;

-- TEST: Entdecken: Filter Alter, Land, Zivilstand
do $$
declare w  uuid := tests.complete_user('41791000111', 'female');
        m1 uuid := tests.complete_user('41791000112', 'male', (current_date - interval '25 years')::date - 1, 'CH', 'single');
        m2 uuid := tests.complete_user('41791000113', 'male', (current_date - interval '40 years')::date - 1, 'CH', 'single');
        m3 uuid := tests.complete_user('41791000114', 'male', (current_date - interval '28 years')::date - 1, 'DE', 'single');
        m4 uuid := tests.complete_user('41791000115', 'male', (current_date - interval '28 years')::date - 1, 'CH', 'divorced');
begin
  perform tests.as_user(w);
  perform public.set_discovery_filters('{"age_min": 20, "age_max": 35, "countries": ["CH"], "marital": ["single"]}');
  perform tests.as_admin();
  perform tests.expect_eq(tests.suggested(w), array[m1], 'nur m1 passt zu allen Filtern');
  perform tests.as_user(w);
  perform public.set_discovery_filters('{"countries": ["CH", "DE"]}');
  perform tests.as_admin();
  perform tests.expect_eq(cardinality(tests.suggested(w)), 4, 'Filter geändert → neue Auswahl, alle 4');
end $$;

-- TEST: Entdecken: ungültige Filter werden abgelehnt
do $$
declare w uuid := tests.complete_user('41791000121', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error($q$select public.set_discovery_filters('{"age_min": 16}')$q$, 'invalid_filters', 'unter 18');
  perform tests.expect_error($q$select public.set_discovery_filters('{"age_min": 40, "age_max": 30}')$q$, 'invalid_filters', 'min > max');
  perform tests.expect_error($q$select public.set_discovery_filters('{"countries": ["Schweiz"]}')$q$, 'invalid_filters', 'kein Ländercode');
  perform tests.expect_error($q$select public.set_discovery_filters('{"marital": ["married"]}')$q$, 'invalid_filters', 'falscher Zivilstand');
  perform tests.expect_error($q$select public.set_discovery_filters('{"is_gold": true}')$q$, 'invalid_filters', 'unbekannter Schlüssel');
  perform tests.expect_eq(public.set_discovery_filters('{"countries": []}'), '{}'::jsonb, 'leere Liste = alle Länder');
end $$;

-- TEST: Entdecken: gegenseitiges Interesse ergibt einen Match, einseitiges nicht
do $$
declare w uuid := tests.complete_user('41791000131', 'female');
        m uuid := tests.complete_user('41791000132', 'male');
        r record;
begin
  perform tests.suggested(w);
  perform tests.suggested(m);
  perform tests.as_user(w);
  select * into r from public.express_interest(m);
  perform tests.expect_eq(r.matched, false, 'erst einseitig');
  perform tests.expect_eq((select count(*) from public.get_matches()), 0::bigint, 'noch kein Match');
  perform tests.as_user(m);
  select * into r from public.express_interest(w);
  perform tests.expect_eq(r.matched, true, 'jetzt gegenseitig');
  perform tests.expect_eq((select first_name from public.get_matches()), 'Test', 'Match sichtbar für ihn');
  perform tests.as_user(w);
  perform tests.expect_eq((select match_id from public.get_matches()), r.match_id, 'und für sie');
  perform tests.as_admin();
  delete from public.daily_suggestions;
  delete from public.likes;
  perform tests.expect_eq(tests.suggested(w), '{}'::uuid[], 'Match wird nicht mehr vorgeschlagen');
end $$;

-- TEST: Entdecken: Interesse nur für heutige, offene Vorschläge
do $$
declare w  uuid := tests.complete_user('41791000141', 'female');
        m1 uuid := tests.complete_user('41791000142', 'male');
        w2 uuid := tests.complete_user('41791000143', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.express_interest(%L)', m1), 'not_available', 'nicht vorgeschlagen');
  perform tests.expect_error(format('select public.skip_profile(%L)', m1), 'not_available', 'Überspringen ebenso');
  perform tests.as_admin();
  perform tests.suggested(w);
  perform tests.as_user(w);
  perform public.skip_profile(m1);
  perform tests.expect_error(format('select public.express_interest(%L)', m1), 'not_available', 'schon bewertet');
  perform tests.expect_error(format('select public.express_interest(%L)', w2), 'not_available', 'gleiches Geschlecht');
end $$;

-- TEST: Entdecken: Blockieren beendet den Match und entfernt ihn aus der Liste
do $$
declare w uuid := tests.complete_user('41791000151', 'female');
        m uuid := tests.complete_user('41791000152', 'male');
begin
  insert into public.matches (user_a, user_b) values (least(w, m), greatest(w, m));
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.get_matches()), 1::bigint, 'Match da');
  perform public.block_user(w);
  perform tests.expect_eq((select count(*) from public.get_matches()), 0::bigint, 'nach Blockieren weg');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.get_matches()), 0::bigint, 'auch bei ihr weg');
  perform tests.expect_error(format('select public.block_user(%L)', w), 'not_available', 'sich selbst blockieren');
end $$;

-- TEST: Entdecken: Testprofile nur für Testkonten
do $$
declare w    uuid := tests.complete_user('41791000161', 'female');
        demo uuid := tests.complete_user('41791000162', 'male');
begin
  update public.profiles set is_demo = true where id = demo;
  perform tests.expect_eq(tests.suggested(w), '{}'::uuid[], 'normales Konto sieht kein Testprofil');
  update public.profiles set is_tester = true where id = w;
  perform tests.expect_eq(tests.suggested(w), array[demo], 'Testkonto sieht es');
end $$;

-- TEST: Entdecken: unvollständiges oder gesperrtes eigenes Profil bekommt keine Vorschläge
do $$
declare a uuid := tests.registered('41791000171', 'female');
        b uuid := tests.complete_user('41791000172', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_error('select * from public.get_daily_suggestions()', 'profile_incomplete', 'unvollständig');
  perform tests.as_admin();
  update public.profiles set account_status = 'banned' where id = b;
  perform tests.as_user(b);
  perform tests.expect_error('select * from public.get_daily_suggestions()', 'account_banned', 'gesperrt');
  perform tests.as_anon();
  perform tests.expect_error('select * from public.get_daily_suggestions()', 'permission denied', 'nicht angemeldet');
end $$;

-- TEST: Entdecken: die App kann nichts direkt schreiben oder fremde Daten lesen
do $$
declare w uuid := tests.complete_user('41791000181', 'female');
        m uuid := tests.complete_user('41791000182', 'male');
        x uuid := tests.complete_user('41791000183', 'male');
begin
  insert into public.likes (from_id, to_id, action) values (m, w, 'interest'), (x, w, 'pass');
  insert into public.matches (user_a, user_b) values (least(m, w), greatest(m, w));
  perform tests.suggested(w);
  perform tests.as_user(w);
  perform tests.expect_error(format($q$insert into public.likes (from_id, to_id, action) values (%L, %L, 'interest')$q$, w, x), 'permission denied', 'Like direkt');
  perform tests.expect_error(format($q$insert into public.matches (user_a, user_b) values (%L, %L)$q$, least(w, x), greatest(w, x)), 'permission denied', 'Match direkt');
  perform tests.expect_error(format($q$insert into public.blocks (blocker_id, blocked_id) values (%L, %L)$q$, w, x), 'permission denied', 'Block direkt');
  perform tests.expect_error('select * from public.daily_suggestions', 'permission denied', 'Vorschläge direkt');
  perform tests.expect_error(format('update public.profiles set is_tester = true where id = %L', w), 'permission denied', 'Tester setzen');
  perform tests.expect_error(format('update public.profiles set is_demo = true where id = %L', w), 'permission denied', 'Demo setzen');
  perform tests.expect_error(format($q$update public.profiles set account_status = 'active' where id = %L$q$, w), 'permission denied', 'Status setzen');
  perform tests.expect_error(format($q$update public.profiles set discovery_filters = '{}' where id = %L$q$, w), 'permission denied', 'Filter ohne Prüfung');
  perform tests.expect_eq((select count(*) from public.likes), 0::bigint, 'fremde Likes unsichtbar');
  perform tests.expect_eq((select count(*) from public.profiles), 1::bigint, 'fremde Profile unsichtbar');
  perform tests.expect_error(format('select public.value_match(%L, %L)', w, m), 'permission denied', 'Werte-Match direkt');
  perform tests.as_user(x);
  perform tests.expect_eq((select count(*) from public.matches), 0::bigint, 'fremder Match unsichtbar');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.matches), 1::bigint, 'eigener Match sichtbar');
end $$;

-- TEST: Entdecken: Zeitzone muss gültig sein, Foto-Einstellung änderbar
do $$
declare w uuid := tests.complete_user('41791000191', 'female');
begin
  perform tests.as_user(w);
  update public.profiles set timezone = 'Asia/Karachi', show_photos_unblurred = true where id = w;
  perform tests.expect_error(format($q$update public.profiles set timezone = 'Mond/Basis' where id = %L$q$, w), 'invalid_timezone', 'erfundene Zeitzone');
end $$;

-- TEST: Entdecken: Testnummern aus app_config werden bei der Registrierung Testkonten; die Liste ist nicht lesbar
do $$
declare t uuid;
        n uuid;
begin
  update public.app_config set value = '["41791000901"]' where key = 'tester_phones';
  t := tests.registered('41791000901', 'female');
  n := tests.registered('41791000902', 'female');
  perform tests.expect_eq((select is_tester from public.profiles where id = t), true, 'Testnummer → Testkonto');
  perform tests.expect_eq((select is_tester from public.profiles where id = n), false, 'andere Nummer → normal');
  perform tests.as_user(n);
  perform tests.expect_eq((select count(*) from public.app_config where key = 'tester_phones'), 0::bigint, 'App sieht die Liste nicht');
  perform tests.expect_eq((select count(*) from public.app_config where key = 'daily_free'), 1::bigint, 'andere Einstellungen schon');
end $$;
