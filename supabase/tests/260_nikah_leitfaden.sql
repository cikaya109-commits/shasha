-- TEST: Fragen vor der Nikah: nur die zwei im Match sehen und haken ab, beide sehen beide Häkchen
do $$
declare a uuid := tests.complete_user('41791130001', 'female');
        b uuid := tests.complete_user('41791130002', 'male');
        c uuid := tests.complete_user('41791130003', 'male');
        m uuid := tests.make_match(a, b);
        r record;
begin
  perform tests.as_user(a);
  perform tests.expect_eq(public.set_nikah_topic(m, 'children', true), true, 'A hakt Kinder ab');
  perform tests.expect_eq(public.set_nikah_topic(m, 'children', true), true, 'doppelt geht ohne Fehler');
  perform public.set_nikah_topic(m, 'money', true);
  perform tests.expect_error(format('select public.set_nikah_topic(%L, %L, true)', m, 'quatsch'), 'nikah_topics_topic_check', 'unbekanntes Thema: nein');

  perform tests.as_user(b);
  perform public.set_nikah_topic(m, 'children', true);
  select * into r from public.get_nikah_topics(m) where topic = 'children';
  perform tests.expect_eq(r.me and r.other, true, 'Kinder: beide');
  select * into r from public.get_nikah_topics(m) where topic = 'money';
  perform tests.expect_eq((not r.me) and r.other, true, 'Geld: nur A, aus Sicht von B');
  perform public.set_nikah_topic(m, 'children', false);
  select * into r from public.get_nikah_topics(m) where topic = 'children';
  perform tests.expect_eq((not r.me) and r.other, true, 'B nimmt eigenes Häkchen weg, A bleibt');

  -- Fremde: nichts
  perform tests.as_user(c);
  perform tests.expect_error(format('select * from public.get_nikah_topics(%L)', m), 'not_available', 'Fremder liest: nein');
  perform tests.expect_error(format('select public.set_nikah_topic(%L, %L, true)', m, 'faith'), 'not_available', 'Fremder schreibt: nein');
  perform tests.expect_error('select * from public.nikah_topics', 'permission denied', 'Tabelle direkt: nein');

  -- Blockiert: nichts mehr
  perform tests.as_admin();
  insert into public.blocks (blocker_id, blocked_id) values (b, a);
  perform tests.as_user(a);
  perform tests.expect_error(format('select * from public.get_nikah_topics(%L)', m), 'not_available', 'nach Blockieren: nein');

  -- Beendet: lesen ja, ändern nein
  perform tests.as_admin();
  delete from public.blocks where blocker_id = b and blocked_id = a;
  update public.matches set status = 'ended' where id = m;
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from public.get_nikah_topics(m)), 2::bigint, 'beendet: lesen geht');
  perform tests.expect_error(format('select public.set_nikah_topic(%L, %L, true)', m, 'faith'), 'not_available', 'beendet: ändern nein');
  perform tests.expect_eq(jsonb_array_length(public.export_my_data()->'nikah_topics_done'), 2, 'im Daten-Export');

  perform tests.as_anon();
  perform tests.expect_error(format('select * from public.get_nikah_topics(%L)', m), 'permission denied', 'Besucher: nein');
  perform tests.as_admin();
end $$;
