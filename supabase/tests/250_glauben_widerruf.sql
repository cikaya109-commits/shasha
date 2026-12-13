-- TEST: Glaubensangaben: Widerruf löscht Antworten und Kopftuch-Angabe, Konto bleibt, neu speichern erst nach erneuter Zustimmung
do $$
declare w uuid := tests.complete_user('41791120001', 'female');
        o uuid := tests.complete_user('41791120002', 'female');
        st jsonb;
begin
  update public.profiles set cover = 'hijab' where id = w;
  perform tests.answer(w, 1::smallint, 0::smallint, array[0]::smallint[]);
  perform tests.answer(o, 1::smallint, 0::smallint, array[0]::smallint[]);

  perform tests.as_user(w);
  st := public.my_faith_consent();
  perform tests.expect_eq((st->>'active')::boolean, true, 'Zustimmung aktiv');
  perform tests.expect_eq(public.withdraw_faith_consent(), true, 'widerrufen');
  st := public.my_faith_consent();
  perform tests.expect_eq((st->>'active')::boolean, false, 'nicht mehr aktiv');
  perform tests.expect_eq(st->>'withdrawn_at' is not null, true, 'Datum gespeichert');
  perform tests.expect_eq((select count(*) from public.value_answers where user_id = w), 0::bigint, 'Antworten gelöscht');
  perform tests.expect_eq((select cover::text from public.profiles where id = w), null::text, 'Kopftuch-Angabe gelöscht');
  perform tests.expect_eq((select account_status::text from public.profiles where id = w), 'active', 'Konto bleibt');
  st := public.export_my_data();
  perform tests.expect_eq(exists (select 1 from jsonb_array_elements(st->'account'->'consents') c where c->>'kind' = 'faith_data' and c->>'withdrawn_at' is not null), true, 'Widerruf im Daten-Export');

  -- ohne Zustimmung nichts neu speichern
  perform tests.expect_error(format('insert into public.value_answers (user_id, question_id, answer, accepted, importance) values (%L, 1, 0, %L, ''important'')', w, '{0}'), 'faith_consent_missing', 'Antwort ohne Zustimmung: nein');
  perform tests.expect_error(format('update public.profiles set cover = ''niqab'' where id = %L', w), 'faith_consent_missing', 'Kopftuch ohne Zustimmung: nein');
  update public.profiles set city = 'Bern', city_id = 2661552 where id = w;   -- anderes ändern geht weiter
  perform tests.expect_eq((select city from public.profiles where id = w), 'Bern', 'Profil sonst änderbar');

  -- wieder zustimmen
  perform tests.expect_eq(public.give_faith_consent(), true, 'wieder zugestimmt');
  perform tests.expect_eq((public.my_faith_consent()->>'active')::boolean, true, 'wieder aktiv');
  insert into public.value_answers (user_id, question_id, answer, accepted, importance) values (w, 1, 0, '{0}', 'important');
  update public.profiles set cover = 'niqab' where id = w;
  perform tests.expect_eq((select cover::text from public.profiles where id = w), 'niqab', 'Kopftuch wieder speicherbar');

  -- andere Person unberührt
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from public.value_answers where user_id = o), 1::bigint, 'andere Person unberührt');
  perform tests.as_anon();
  perform tests.expect_error('select public.withdraw_faith_consent()', 'permission denied', 'Besucher: nein');
  perform tests.as_admin();
end $$;
