-- TEST: Verifizierung: bestanden mit passendem Geburtsdatum und Geschlecht → Abzeichen; doppelte Meldung ändert nichts
do $$
declare w uuid := tests.complete_user('41791002001', 'female', date '1995-05-05');
        r record;
begin
  perform tests.expect_eq(public.verify_can_start(w), 'ok', 'darf starten');
  perform public.verify_session_created(w, 'sess-1');
  perform tests.expect_eq(public.verify_update('sess-1', 'submitted'), 'submitted', 'eingereicht');
  perform tests.expect_eq(public.verify_update('sess-1', 'started'), 'submitted', 'spätes «started» ignoriert');
  perform tests.expect_eq(public.verify_update('sess-1', 'approved', 9001, date '1995-05-05', 'F'), 'approved', 'bestanden');
  perform tests.expect_eq((select verified_level from public.profiles where id = w), 1::smallint, 'Abzeichen');
  perform tests.expect_eq(public.verify_update('sess-1', 'declined', 9102), 'approved', 'späte Ablehnung überschreibt nicht');
  perform tests.expect_eq(public.verify_update('unbekannt', 'approved'), 'unknown', 'fremde Sitzung');
  perform tests.expect_eq((select count(*) from private.verify_photo_queue where user_id = w), 1::bigint, 'steht auf der Fotovergleichsliste');
  perform tests.expect_error(format('select public.verify_can_start(%L)', w), 'already_verified', 'schon geprüft');

  perform tests.as_user(w);
  select * into r from public.get_my_verification();
  perform tests.expect_eq(r.verified, true, 'App sieht: geprüft');
  perform tests.expect_eq(r.status, 'approved', 'Stand');
  perform tests.expect_eq((select count(*) from public.verifications), 1::bigint, 'eigene Prüfung lesbar');
  perform tests.expect_error('select provider_ref from public.verifications', 'permission denied', 'Sitzungsnummer nicht lesbar');
end $$;

-- TEST: Verifizierung: Geburtsdatum, Geschlecht oder fehlendes Datum passen nicht → kein Abzeichen
do $$
declare w uuid := tests.complete_user('41791002011', 'female', date '1995-05-05');
begin
  perform public.verify_session_created(w, 'sess-a');
  perform tests.expect_eq(public.verify_update('sess-a', 'approved', 9001, date '1996-05-05', 'F'), 'mismatch', 'anderes Geburtsdatum');
  perform public.verify_session_created(w, 'sess-b');
  perform tests.expect_eq(public.verify_update('sess-b', 'approved', 9001, date '1995-05-05', 'M'), 'mismatch', 'anderes Geschlecht');
  perform public.verify_session_created(w, 'sess-c');
  perform tests.expect_eq(public.verify_update('sess-c', 'approved', 9001, null, 'F'), 'mismatch', 'kein Geburtsdatum');
  perform tests.expect_eq((select verified_level from public.profiles where id = w), 0::smallint, 'kein Abzeichen');
  perform tests.expect_eq((select array_agg(reason order by provider_ref) from public.verifications where user_id = w), array['birthdate', 'gender', 'no_birthdate'], 'Gründe');
  perform tests.expect_error(format('select public.verify_can_start(%L)', w), 'too_many_attempts', '3 Entscheide in 30 Tagen → Schluss');
end $$;

-- TEST: Verifizierung: abgebrochene Versuche zählen nicht; nach 30 Tagen wieder möglich
do $$
declare w uuid := tests.complete_user('41791002021', 'male');
begin
  perform public.verify_session_created(w, 's1'); perform public.verify_update('s1', 'abandoned');
  perform public.verify_session_created(w, 's2'); perform public.verify_update('s2', 'expired');
  perform public.verify_session_created(w, 's3'); perform public.verify_update('s3', 'declined', 9102);
  perform public.verify_session_created(w, 's4'); perform public.verify_update('s4', 'resubmission_requested', 9103);
  perform public.verify_session_created(w, 's5'); perform public.verify_update('s5', 'declined', 9102);
  perform tests.expect_eq((select greatest(0, 3 - private.verify_decisions_30d(w))), 0, 'drei Entscheide');
  perform tests.expect_error(format('select public.verify_can_start(%L)', w), 'too_many_attempts', 'gesperrt');
  update public.verifications set created_at = now() - interval '31 days' where user_id = w;
  perform tests.expect_eq(public.verify_can_start(w), 'ok', 'nach 30 Tagen wieder');
end $$;

-- TEST: Verifizierung: Moderation – Foto passt nicht → Abzeichen weg; neues Hauptfoto → wieder auf die Liste
do $$
declare w uuid := tests.complete_user('41791002031', 'female', date '1995-05-05');
        m uuid := tests.complete_user('41791002032', 'male', date '1990-01-01');
        ph uuid;
begin
  perform public.verify_session_created(w, 'pw'); perform public.verify_update('pw', 'approved', 9001, date '1995-05-05', 'F');
  perform public.verify_photo_result(w, true);
  perform tests.expect_eq((select count(*) from private.verify_photo_queue where user_id = w), 0::bigint, 'verglichen: nicht mehr auf der Liste');
  ph := tests.add_photo(w, 'approved');
  update public.photos set position = case when id = ph then 0 else 1 end where user_id = w;
  perform tests.expect_eq((select count(*) from private.verify_photo_queue where user_id = w), 1::bigint, 'neues Hauptfoto → wieder auf der Liste');

  perform public.verify_session_created(m, 'pm'); perform public.verify_update('pm', 'approved', 9001, date '1990-01-01', 'M');
  perform public.verify_photo_result(m, false);
  perform tests.expect_eq((select verified_level from public.profiles where id = m), 0::smallint, 'Foto passt nicht → Abzeichen weg');
end $$;

-- TEST: Verifizierung: die App kann nichts selbst setzen
do $$
declare w uuid := tests.complete_user('41791002041', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('update public.profiles set verified_level = 1 where id = %L', w), 'permission denied', 'Stufe nicht änderbar');
  perform tests.expect_error(format($q$insert into public.verifications (user_id, status) values (%L, 'approved')$q$, w), 'permission denied', 'keine eigene Prüfung eintragen');
  perform tests.expect_error(format('select public.verify_update(%L, %L)', 'x', 'approved'), 'permission denied', 'Meldung nur vom Server');
  perform tests.expect_error(format('select public.verify_can_start(%L)', w), 'permission denied', 'Start nur über den Server');
  perform tests.expect_error(format('select public.verify_photo_result(%L, true)', w), 'permission denied', 'Fotovergleich nur Moderation');
end $$;

-- TEST: Sicherheit 5.5: derselbe Ausweis verifiziert kein zweites Konto; Nummer wird nicht gespeichert
do $$
declare a uuid := tests.complete_user('41791002051', 'female', date '1995-05-05');
        b uuid := tests.complete_user('41791002052', 'female', date '1995-05-05');
begin
  perform public.verify_session_created(a, 'da');
  perform tests.expect_eq(public.verify_update('da', 'approved', 9001, date '1995-05-05', 'F', 'CH', 'X1234567'), 'approved', 'erstes Konto');
  perform public.verify_session_created(b, 'db');
  perform tests.expect_eq(public.verify_update('db', 'approved', 9001, date '1995-05-05', 'F', 'ch', 'x 123-4567'), 'mismatch', 'gleicher Ausweis (andere Schreibweise) beim zweiten Konto');
  perform tests.expect_eq((select reason from public.verifications where provider_ref = 'db'), 'duplicate', 'Grund: doppelt');
  perform tests.expect_eq((select verified_level from public.profiles where id = b), 0::smallint, 'kein Abzeichen');
  perform tests.expect_eq((select count(*) from public.verifications where doc_hash like '%1234567%'), 0::bigint, 'Nummer nicht im Klartext');
  perform tests.expect_eq((select length(doc_hash) from public.verifications where provider_ref = 'da'), 64, 'nur Fingerabdruck');
  perform tests.as_user(a);
  perform tests.expect_error('select doc_hash from public.verifications', 'permission denied', 'Fingerabdruck für die App unsichtbar');
end $$;

-- TEST: Sicherheit 5.5: Tagesgrenze für alle zusammen; Grenze für die App unsichtbar
do $$
declare w uuid := tests.complete_user('41791002061', 'male');
        n integer := (select count(*) from public.verifications where created_at > now() - interval '24 hours');
begin
  update public.app_config set value = to_jsonb(n + 1) where key = 'verify_daily_cap';
  perform tests.expect_eq(public.verify_can_start(w), 'ok', 'unter der Grenze');
  perform public.verify_session_created(w, 'cap1');
  perform tests.expect_error(format('select public.verify_can_start(%L)', w), 'verify_paused', 'Grenze erreicht → Pause');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.app_config where key = 'verify_daily_cap'), 0::bigint, 'Grenze nicht lesbar');
end $$;
