-- TEST: Gold: «Wer hat Interesse gezeigt» – Anzahl für alle, Liste und Antworten nur mit Gold
do $$
declare w  uuid := tests.complete_user('41791001951', 'female');
        m1 uuid := tests.complete_user('41791001952', 'male');
        m2 uuid := tests.complete_user('41791001953', 'male');
        m3 uuid := tests.complete_user('41791001954', 'male');
        r record;
begin
  -- drei Männer zeigen w Interesse
  perform tests.suggested(m1); perform tests.suggested(m2); perform tests.suggested(m3);
  perform tests.as_user(m1); perform public.express_interest(w);
  perform tests.as_user(m2); perform public.express_interest(w);
  perform tests.as_user(m3); perform public.express_interest(w);

  perform tests.as_user(w);
  perform tests.expect_eq(public.get_admirer_count(), 3, 'Gratis: Anzahl sichtbar');
  perform tests.expect_error('select * from public.get_admirers()', 'gold_required', 'Gratis: keine Liste');
  perform tests.expect_error(format('select * from public.express_interest(%L)', m1), 'not_available', 'Gratis: nicht direkt antworten');
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.photo_access(w, array[m1])), 0::bigint, 'Gratis: keine Fotos');

  perform tests.as_admin();
  perform public.apply_subscription(w, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  insert into public.blocks (blocker_id, blocked_id) values (m3, w);   -- m3 blockiert w → nicht mehr in der Liste

  perform tests.as_user(w);
  perform tests.expect_eq((select array_agg(id order by id) from public.get_admirers()), (select array_agg(x order by x) from unnest(array[m1, m2]) x), 'Gold: Liste ohne Blockierte');
  perform tests.expect_eq(public.get_admirer_count(), 2, 'Anzahl ohne Blockierte');
  perform tests.as_admin();
  select * into r from public.photo_access(w, array[m1]) limit 1;
  perform tests.expect_eq(r.blur_path is not null and r.full_path is null, true, 'Gold: Fotos nur unscharf');
  perform tests.as_user(w);

  select * into r from public.express_interest(m1);
  perform tests.expect_eq(r.matched, true, 'Gold: Interesse zurück → Match');
  perform public.skip_profile(m2);
  perform tests.expect_eq(public.get_admirer_count(), 0, 'beantwortet → nicht mehr in der Liste');
  perform tests.expect_error(format('select public.skip_profile(%L)', m2), 'not_available', 'zweimal antworten geht nicht');
  perform tests.expect_error(format('select * from public.express_interest(%L)', m3), 'not_available', 'Blockierte: kein Match');
end $$;

-- TEST: Gold: erweiterte Filter nur mit Gold; Bedeckung nur für Männer, Grösse nur für Frauen; ohne Gold wirkungslos
do $$
declare w  uuid := tests.complete_user('41791001961', 'female');
        m  uuid := tests.complete_user('41791001962', 'male');
        m1 uuid := tests.complete_user('41791001963', 'male');
        m2 uuid := tests.complete_user('41791001964', 'male');
        w1 uuid := tests.complete_user('41791001965', 'female');
        w2 uuid := tests.complete_user('41791001966', 'female');
begin
  update public.profiles set height_cm = 185, children = 2, nationality = 'TR', relocate = 'yes' where id = m2;
  update public.profiles set cover = 'hijab' where id = w1;
  update public.profiles set cover = 'none' where id = w2;

  perform tests.as_user(w);
  perform tests.expect_error($q$select public.set_discovery_filters('{"height_min": 180}')$q$, 'gold_required', 'ohne Gold: Grösse');
  perform tests.expect_error($q$select public.set_discovery_filters('{"nationalities": ["TR"]}')$q$, 'gold_required', 'ohne Gold: Nationalität');
  perform tests.as_user(m);
  perform tests.expect_error($q$select public.set_discovery_filters('{"cover": ["hijab"]}')$q$, 'gold_required', 'ohne Gold: Bedeckung');

  perform tests.as_admin();
  perform public.apply_subscription(w, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  perform public.apply_subscription(m, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);

  perform tests.as_user(w);
  perform tests.expect_error($q$select public.set_discovery_filters('{"cover": ["hijab"]}')$q$, 'invalid_filters', 'Frau: keine Bedeckung');
  perform tests.expect_error($q$select public.set_discovery_filters('{"height_min": 120}')$q$, 'invalid_filters', 'Grösse unter 140');
  perform tests.expect_error($q$select public.set_discovery_filters('{"height_min": 190, "height_max": 180}')$q$, 'invalid_filters', 'min > max');
  perform tests.expect_error($q$select public.set_discovery_filters('{"children": "viele"}')$q$, 'invalid_filters', 'Kinder falsch');
  perform tests.expect_error($q$select public.set_discovery_filters('{"timing": ["sofort"]}')$q$, 'invalid_filters', 'Zeitpunkt falsch');
  perform tests.expect_error($q$select public.set_discovery_filters('{"nationalities": ["Türkei"]}')$q$, 'invalid_filters', 'Nationalität ohne Code');

  perform public.set_discovery_filters('{"height_min": 180}');
  perform tests.expect_eq(tests.suggested(w), array[m2], 'Grösse ab 180: nur m2');
  perform tests.as_user(w);
  perform public.set_discovery_filters('{"children": "none"}');
  perform tests.expect_eq((select array_agg(x order by x) from unnest(tests.suggested(w)) x), (select array_agg(x order by x) from unnest(array[m, m1]) x), 'ohne Kinder');
  perform tests.as_user(w);
  perform public.set_discovery_filters('{"nationalities": ["TR"], "relocate": ["yes"], "timing": ["within_1_year"]}');
  perform tests.expect_eq(tests.suggested(w), array[m2], 'Nationalität + Umzug + Zeitpunkt');

  perform tests.as_user(m);
  perform public.set_discovery_filters('{"cover": ["hijab", "niqab"]}');
  perform tests.expect_eq(tests.suggested(m), array[w1], 'Bedeckung: nur w1 (ohne Angabe fällt weg)');

  -- Gold endet → Filter bleiben gespeichert, wirken aber nicht mehr
  perform tests.as_admin();
  update public.subscriptions set expires_at = now() - interval '1 hour', status = 'expired' where user_id = w;
  perform private.gold_expire_tick();
  delete from public.daily_suggestions where user_id = w;
  perform tests.expect_eq(cardinality(tests.suggested(w)), 3, 'ohne Gold: alle 3 Männer');
end $$;

-- TEST: Sicherheit 6: Testkäufe geben nur Testkonten Gold; Interesse älter als 90 Tage zählt nicht
do $$
declare n  uuid := tests.complete_user('41791001971', 'female');
        tt uuid := tests.complete_user('41791001972', 'female');
        m1 uuid := tests.complete_user('41791001973', 'male');
        m2 uuid := tests.complete_user('41791001974', 'male');
begin
  update public.profiles set is_tester = true where id = tt;
  perform tests.expect_eq(public.apply_subscription(n, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true, true), false, 'Testkauf, normales Konto: kein Gold');
  perform tests.expect_eq((select is_gold from public.profiles where id = n), false, 'normales Konto bleibt ohne Gold');
  perform tests.expect_eq(public.apply_subscription(tt, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true, true), true, 'Testkauf, Testkonto: Gold');
  perform tests.expect_eq(public.apply_subscription(n, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true, false), true, 'echter Kauf: Gold');
  perform tests.expect_eq(public.apply_subscription(n, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true, true), false, 'danach nur noch Testkauf: Gold weg');
  perform tests.expect_eq((select is_gold from public.profiles where id = n), false, 'Gold weg');

  insert into public.likes (from_id, to_id, action, created_at) values
    (m1, tt, 'interest', now() - interval '91 days'),
    (m2, tt, 'interest', now() - interval '10 days');
  perform tests.as_user(tt);
  perform tests.expect_eq(public.get_admirer_count(), 1, 'nur das Interesse der letzten 90 Tage');
  perform tests.expect_eq((select array_agg(id) from public.get_admirers()), array[m2], 'Liste ebenso');
  perform tests.expect_error(format('select * from public.express_interest(%L)', m1), 'not_available', 'altes Interesse: keine Direktantwort');
end $$;
