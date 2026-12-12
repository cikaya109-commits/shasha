-- TEST: Bildschirmfoto-Hinweis: nur im eigenen Match, höchstens einmal pro Minute, beide sehen ihn
do $$
declare a uuid := tests.complete_user('41791140001', 'female');
        b uuid := tests.complete_user('41791140002', 'male');
        c uuid := tests.complete_user('41791140003', 'male');
        m uuid := tests.make_match(a, b);
        r record;
begin
  perform tests.as_user(b);
  perform tests.expect_eq(public.note_screenshot(m, 'chat'), true, 'B macht Bildschirmfoto im Chat');
  perform tests.expect_eq(public.note_screenshot(m, 'profile'), false, 'gleich danach: kein zweiter Eintrag');

  perform tests.as_user(a);
  perform tests.expect_error(format('select public.note_screenshot(%L, %L)', m, 'irgendwo'), 'screenshot_events_place_check', 'unbekannter Ort: nein');
  select * into r from public.get_screenshot_events(m);
  perform tests.expect_eq(r.by_me, false, 'A sieht: von der anderen Person');
  perform tests.expect_eq(r.place, 'chat', 'A sieht: im Chat');
  perform tests.expect_eq((select count(*) from public.get_screenshot_events(m)), 1::bigint, 'genau ein Eintrag');

  perform tests.as_user(c);
  perform tests.expect_error(format('select public.note_screenshot(%L, %L)', m, 'chat'), 'not_available', 'Fremder meldet: nein');
  perform tests.expect_error(format('select * from public.get_screenshot_events(%L)', m), 'not_available', 'Fremder liest: nein');
  perform tests.expect_error('select * from public.screenshot_events', 'permission denied', 'Tabelle direkt: nein');

  perform tests.as_user(b);
  perform tests.expect_eq(jsonb_array_length(public.export_my_data()->'screenshots_taken'), 1, 'im Daten-Export von B');

  perform tests.as_anon();
  perform tests.expect_error(format('select * from public.get_screenshot_events(%L)', m), 'permission denied', 'Besucher: nein');
  perform tests.as_admin();
end $$;
