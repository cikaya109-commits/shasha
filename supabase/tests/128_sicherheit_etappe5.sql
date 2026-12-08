-- TEST: Auto-Pause: neue Konten ohne echten Kontakt können niemanden pausieren lassen
do $$
declare m  uuid := tests.complete_user('41791001281', 'male');
        w1 uuid := tests.complete_user('41791001282', 'female');
        w2 uuid := tests.complete_user('41791001283', 'female');
        w3 uuid := tests.complete_user('41791001284', 'female');
begin
  -- Nur eigenes Interesse an m (das kann jede Person selbst auslösen) – zählt nicht als Kontakt
  insert into public.likes (from_id, to_id, action) values (w1, m, 'interest'), (w2, m, 'interest'), (w3, m, 'interest');
  perform tests.as_user(w1); perform public.report_user(m, 'fake', null, false);
  perform tests.as_user(w2); perform public.report_user(m, 'fake', null, false);
  perform tests.as_user(w3); perform public.report_user(m, 'fake', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is null, true, '3 neue Konten ohne Kontakt: keine Pause');
  perform tests.expect_eq((select count(*) from public.reports where reported_id = m), 3::bigint, 'Meldungen sind trotzdem gespeichert');
end $$;

-- TEST: Auto-Pause: ältere Konten und Interesse der gemeldeten Person zählen; Melder in Prüfung nicht
do $$
declare m  uuid := tests.complete_user('41791001285', 'male');
        w1 uuid := tests.complete_user('41791001286', 'female');
        w2 uuid := tests.complete_user('41791001287', 'female');
        w3 uuid := tests.complete_user('41791001288', 'female');
        w4 uuid := tests.complete_user('41791001289', 'female');
begin
  update public.profiles set created_at = now() - interval '8 days' where id in (w1, w3);
  insert into public.likes (from_id, to_id, action) values (w1, m, 'interest'), (w3, m, 'interest'), (w4, m, 'interest');
  insert into public.likes (from_id, to_id, action) values (m, w2, 'interest');      -- m zeigte w2 Interesse
  update public.profiles set review_paused_at = now() where id = w3;                 -- w3 selbst in Prüfung
  perform tests.as_user(w1); perform public.report_user(m, 'harassment', null, false);
  perform tests.as_user(w2); perform public.report_user(m, 'harassment', null, false);
  perform tests.as_user(w3); perform public.report_user(m, 'harassment', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is null, true, 'Melder in Prüfung zählt nicht');
  update public.profiles set created_at = now() - interval '8 days' where id = w4;
  perform tests.as_user(w4); perform public.report_user(m, 'harassment', null, false);
  execute 'reset role';
  perform tests.expect_eq((select review_paused_at from public.profiles where id = m) is not null, true, 'älteres Konto + Interesse von m + älteres Konto → Pause');
end $$;

-- TEST: Nachprüfung: Passwort-Prüfung und Zeitplan nur für den Server
do $$
begin
  perform tests.expect_eq((select count(*) from cron.job where jobname = 'photo-recheck'), 1::bigint, 'Zeitplan angelegt');
  perform tests.expect_eq(public.photo_recheck_valid('falsch'), false, 'falsches Passwort');
  perform tests.expect_eq(public.photo_recheck_valid((select decrypted_secret from vault.decrypted_secrets where name = 'photo_recheck_secret')), true, 'richtiges Passwort');
  perform tests.as_user(tests.registered('41791001290', 'female'));
  perform tests.expect_error('select public.photo_recheck_valid(''x'')', 'permission denied', 'App kann Passwort nicht prüfen');
  perform tests.expect_error('select private.photo_recheck_tick()', 'permission denied', 'App kann Nachprüfung nicht auslösen');
  execute 'reset role';
end $$;
