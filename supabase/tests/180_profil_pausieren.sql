-- TEST: Profil pausieren: unsichtbar, sieht selbst niemanden, Chats bleiben, selbst wieder einschalten
do $$
declare w   uuid := tests.complete_user('41791004001', 'female');
        m   uuid := tests.complete_user('41791004002', 'male', date '1993-03-03');
        m2  uuid := tests.complete_user('41791004003', 'male', date '1993-03-03');
        w2  uuid := tests.complete_user('41791004004', 'female');
        mid uuid;
begin
  mid := tests.make_match(w, m);

  -- vorher: m sieht w, w sieht m2
  perform tests.expect_eq(w = any(tests.suggested(m2)), true, 'vorher sichtbar');
  perform tests.expect_eq(m2 = any(tests.suggested(w)), true, 'vorher Vorschläge');

  -- w pausiert sich selbst (eigenes Recht)
  perform tests.as_user(w);
  update public.profiles set is_paused = true where id = w;
  perform tests.as_admin();
  perform tests.expect_eq((select is_paused from public.profiles where id = w), true, 'Pause gespeichert');

  -- für andere unsichtbar (auch offener Vorschlag von heute verschwindet)
  perform tests.expect_eq(w = any(tests.suggested(m2)), false, 'pausiert: offener Vorschlag von heute verschwindet');
  delete from public.daily_suggestions where user_id = m2;
  perform tests.expect_eq(w = any(tests.suggested(m2)), false, 'pausiert: für andere unsichtbar');

  -- sieht selbst niemanden, kann kein Interesse zeigen
  perform tests.expect_eq(cardinality(tests.suggested(w)), 0, 'pausiert: keine eigenen Vorschläge');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.get_outside_suggestions()), 0::bigint, 'pausiert: auch ausserhalb nichts');
  perform tests.expect_error(format('select * from public.express_interest(%L)', m2), 'not_available', 'pausiert: kein Interesse');

  -- Chat bleibt
  perform public.send_message(mid, 'Ich bin nur kurz pausiert.');
  perform tests.as_user(m);
  perform public.send_message(mid, 'Kein Problem.');
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 2::bigint, 'pausiert: Chat geht weiter');

  -- andere können die Pause nicht ändern
  perform tests.as_user(w2);
  update public.profiles set is_paused = false where id = w;
  perform tests.as_admin();
  perform tests.expect_eq((select is_paused from public.profiles where id = w), true, 'andere können Pause nicht beenden');

  -- Pause beenden: wieder sichtbar, wieder Vorschläge
  perform tests.as_user(w);
  update public.profiles set is_paused = false where id = w;
  perform tests.as_admin();
  perform tests.expect_eq(cardinality(tests.suggested(w)) > 0, true, 'nach Pause: wieder Vorschläge');
  delete from public.daily_suggestions where user_id = m2;
  perform tests.expect_eq(w = any(tests.suggested(m2)), true, 'nach Pause: wieder sichtbar');
end $$;
