-- TEST: Ortssuche nur im gewählten Land, nur angemeldet, höchstens 20 Treffer
do $$
declare a uuid := tests.registered('41790000291', 'female');
        n int;
begin
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from public.search_places('CH', 'Zür') where name = 'Zürich')::int, 1, 'Zürich in der Schweiz gefunden');
  perform tests.expect_eq((select count(*) from public.search_places('AD', 'Zür'))::int, 0, 'Zürich nicht in Andorra');
  perform tests.expect_eq((select name from public.search_places('CH', 'zurich') limit 1), 'Zürich', 'ohne Umlaut, grösster Ort zuerst');
  select count(*) into n from public.search_places('DE', 'an');
  perform tests.expect_eq(n <= 20, true, 'höchstens 20 Treffer');
  perform tests.expect_eq((select count(*) from public.search_places('CH', 'Z'))::int, 0, 'erst ab 2 Buchstaben');
  perform tests.expect_eq((select count(*) from public.search_places('CH', '%%'))::int, 0, 'Platzhalter zählen nicht');
  perform tests.expect_error('select count(*) from public.places', 'permission denied', 'Liste nicht direkt lesbar');
  perform tests.as_anon();
  perform tests.expect_error('select * from public.search_places(''CH'', ''Zür'')', 'permission denied', 'ohne Anmeldung keine Suche');
end $$;

-- TEST: Server-Regel – Wohnort muss zum Wohnland passen (Regel für diesen Test eingeschaltet)
do $$
declare a uuid := tests.registered('41790000292', 'female');
        zh int := (select id from public.places where country = 'CH' and name = 'Zürich' order by population desc limit 1);
begin
  alter table public.profiles enable trigger profiles_check_city;
  perform tests.as_user(a);
  update public.profiles set country = 'CH', city = 'egal', city_id = zh where id = a;
  perform tests.expect_eq((select city from public.profiles where id = a), 'Zürich', 'Name kommt aus der Liste');
  perform tests.expect_error(format('update public.profiles set country = ''AD'' where id = %L', a), 'city_country_mismatch', 'anderes Land mit altem Ort: nein');
  perform tests.expect_error(format('update public.profiles set city = ''Zürich'', city_id = null where id = %L', a), 'city_country_mismatch', 'frei getippter Ort: nein');
  update public.profiles set country = 'AD', city = null, city_id = null where id = a;
  perform tests.expect_eq((select city_id from public.profiles where id = a), null::int, 'Land wechseln und Ort leeren: ja');
  perform tests.expect_error(format('update public.profiles set city = ''Zürich'', city_id = %s where id = %L', zh, a), 'city_country_mismatch', 'Zürich in Andorra: nein');
end $$;
