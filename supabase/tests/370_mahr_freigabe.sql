-- TEST: Mahr: nur mit Schalter der Frau, nur im aktiven Match, nie für Fremde; Ausschalten wirkt sofort
do $$
declare w  uuid := tests.complete_user('41791003701', 'female');
        m  uuid := tests.complete_user('41791003702', 'male');
        x  uuid := tests.complete_user('41791003703', 'male');
        mid uuid := tests.make_match(w, m);
        wait uuid := tests.make_match(w, x, 'waiting');
begin
  perform tests.as_user(w);
  update public.private_details set mahr_note = 'Ein Koran und eine Reise' where user_id = w;

  -- Standard aus: niemand sieht sie
  perform tests.as_user(m);
  perform tests.expect_eq(public.get_match_mahr(mid), null::text, 'Schalter aus: unsichtbar');

  perform tests.as_user(w);
  update public.private_details set mahr_share = true where user_id = w;
  perform tests.as_user(m);
  perform tests.expect_eq(public.get_match_mahr(mid), 'Ein Koran und eine Reise', 'Schalter an: Match sieht sie');

  -- Fremde, wartendes Match, fremde Tabelle: nichts
  perform tests.as_user(x);
  perform tests.expect_eq(public.get_match_mahr(mid), null::text, 'Fremder: nichts');
  perform tests.expect_eq(public.get_match_mahr(wait), null::text, 'wartendes Match: nichts');
  perform tests.expect_eq((select count(*) from public.private_details where user_id = w), 0::bigint, 'Tabelle bleibt privat');

  -- Blockiert: nichts
  perform tests.as_admin();
  insert into public.blocks (blocker_id, blocked_id) values (w, m);
  perform tests.as_user(m);
  perform tests.expect_eq(public.get_match_mahr(mid), null::text, 'blockiert: nichts');
  perform tests.as_admin();
  delete from public.blocks where blocker_id = w and blocked_id = m;

  -- Ausschalten wirkt sofort
  perform tests.as_user(w);
  update public.private_details set mahr_share = false where user_id = w;
  perform tests.as_user(m);
  perform tests.expect_eq(public.get_match_mahr(mid), null::text, 'ausgeschaltet: sofort weg');

  -- Mann kann die eigene Freigabe-Spalte nicht für fremde Zeilen setzen
  update public.private_details set mahr_share = true where user_id = w;
  perform tests.as_admin();
  perform tests.expect_eq((select mahr_share from public.private_details where user_id = w), false, 'fremde Zeile unverändert');

  -- Daten-Export der Frau enthält Mahr und Schalter
  perform tests.as_user(w);
  update public.private_details set mahr_share = true where user_id = w;
  perform tests.expect_eq((public.export_my_data()->'private_details'->>'mahr_shown_after_match')::boolean, true, 'Schalter im Daten-Export');
  perform tests.as_admin();
  execute 'reset role';
end $$;
