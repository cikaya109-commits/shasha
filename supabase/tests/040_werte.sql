-- TEST: Werte: perfekte Übereinstimmung = 100 %, alle Themen
do $$
declare a uuid := tests.registered('41790000071', 'female');
        b uuid := tests.registered('41790000072', 'male');
        r record;
begin
  for q in 1..5 loop
    perform tests.answer(a, q::smallint, 0::smallint, '{0,1}', 'important');
    perform tests.answer(b, q::smallint, 1::smallint, '{0,1}', 'very_important');
  end loop;
  select * into r from public.value_match(a, b);
  perform tests.expect_eq(r.percent, 100, '100 %');
  perform tests.expect_eq(r.excluded, false, 'nicht ausgeschlossen');
  perform tests.expect_eq(r.topics, array['children', 'denomination', 'living', 'prayer', 'work_family'], 'alle 5 Themen');
end $$;

-- TEST: Werte: unter 5 gemeinsamen Fragen kein Prozentwert und keine Themen
do $$
declare a uuid := tests.registered('41790000073', 'female');
        b uuid := tests.registered('41790000074', 'male');
        r record;
begin
  for q in 1..4 loop
    perform tests.answer(a, q::smallint, 0::smallint, '{0}');
    perform tests.answer(b, q::smallint, 0::smallint, '{0}');
  end loop;
  perform tests.answer(a, 5::smallint, 0::smallint, '{0}');  -- nur A
  perform tests.answer(b, 6::smallint, 0::smallint, '{0}');  -- nur B
  select * into r from public.value_match(a, b);
  perform tests.expect_eq(r.common, 4, '4 gemeinsame');
  perform tests.expect_eq(r.percent, null::integer, 'kein Prozentwert');
  perform tests.expect_eq(r.topics, '{}'::text[], 'keine Themen');
end $$;

-- TEST: Werte: Formel mit Gewichten (Wurzel aus A-Wert × B-Wert) = 82 %
do $$
declare a uuid := tests.registered('41790000075', 'female');
        b uuid := tests.registered('41790000076', 'male');
        r record;
begin
  -- A: Gewichte 50, 10, 1, 10, 1 = 72; B trifft bei 1, 2, 3 → 61/72
  perform tests.answer(a, 1::smallint, 0::smallint, '{0}', 'very_important');
  perform tests.answer(a, 2::smallint, 0::smallint, '{0}', 'important');
  perform tests.answer(a, 3::smallint, 0::smallint, '{0}', 'low');
  perform tests.answer(a, 4::smallint, 0::smallint, '{0}', 'important');
  perform tests.answer(a, 5::smallint, 0::smallint, '{0}', 'low');
  -- B: alles «wichtig» (je 10 = 50); B akzeptiert A überall ausser bei Frage 1 → 40/50
  perform tests.answer(b, 1::smallint, 0::smallint, '{1}');
  perform tests.answer(b, 2::smallint, 0::smallint, '{0}');
  perform tests.answer(b, 3::smallint, 0::smallint, '{0}');
  perform tests.answer(b, 4::smallint, 1::smallint, '{0,1}');
  perform tests.answer(b, 5::smallint, 2::smallint, '{0,2}');
  select * into r from public.value_match(a, b);
  -- Wurzel(61/72 × 40/50) = 0,8233 → 82
  perform tests.expect_eq(r.percent, 82, '82 %');
  perform tests.expect_eq(r.topics, array['children', 'denomination'], 'Themen mit gegenseitigem Treffer');
  select * into r from public.value_match(b, a);
  perform tests.expect_eq(r.percent, 82, 'gleich aus Sicht von B');
end $$;

-- TEST: Werte: Dealbreaker ohne Treffer schliesst aus, in beide Richtungen
do $$
declare a uuid := tests.registered('41790000077', 'female');
        b uuid := tests.registered('41790000078', 'male');
        r record;
begin
  perform tests.answer(a, 3::smallint, 0::smallint, '{0,1}', 'dealbreaker');  -- Kinder: ja
  perform tests.answer(b, 3::smallint, 3::smallint, '{0,1,2,3}', 'low');     -- Kinder: nein
  select * into r from public.value_match(a, b);
  perform tests.expect_eq(r.excluded, true, 'A schliesst B aus');
  select * into r from public.value_match(b, a);
  perform tests.expect_eq(r.excluded, true, 'auch aus Sicht von B');
  -- Mit Treffer ist der Dealbreaker kein Ausschluss
  perform tests.answer(b, 3::smallint, 1::smallint, '{0,1,2,3}', 'low');
  select * into r from public.value_match(a, b);
  perform tests.expect_eq(r.excluded, false, 'Treffer → kein Ausschluss');
end $$;

-- TEST: Werte: ungültige Antworten werden abgelehnt
do $$
declare a uuid := tests.registered('41790000079', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_error(format($q$insert into public.value_answers values (%L, 1, 4, '{0}', 'low')$q$, a), 'invalid_answer', 'Antwort 4 gibt es nicht');
  perform tests.expect_error(format($q$insert into public.value_answers values (%L, 1, 0, '{0,0}', 'low')$q$, a), 'invalid_accepted', 'doppelt akzeptiert');
  perform tests.expect_error(format($q$insert into public.value_answers values (%L, 1, 0, '{5}', 'low')$q$, a), 'invalid_accepted', 'akzeptiert ausserhalb');
  perform tests.expect_error(format($q$insert into public.value_answers values (%L, 1, 0, '{}', 'low')$q$, a), 'check', 'nichts akzeptiert');
  perform tests.expect_error(format($q$insert into public.value_answers values (%L, 99, 0, '{0}', 'low')$q$, a), 'invalid_question|foreign key', 'Frage gibt es nicht');
  insert into public.value_answers (user_id, question_id, answer, accepted, importance) values (a, 1, 0, '{0,1}', 'dealbreaker');
  update public.value_answers set answer = 2, accepted = '{2}' where user_id = a and question_id = 1;
end $$;

-- TEST: Werte: Antworten sind privat (nur die Person selbst, keine Berechnung durch die App)
do $$
declare a uuid := tests.registered('41790000080', 'female');
        b uuid := tests.registered('41790000081', 'male');
begin
  perform tests.answer(a, 1::smallint, 0::smallint, '{0}');
  perform tests.as_user(b);
  perform tests.expect_eq((select count(*) from public.value_answers), 0::bigint, 'B sieht nichts von A');
  perform tests.expect_error(format($q$insert into public.value_answers values (%L, 2, 0, '{0}', 'low')$q$, a), 'row-level security', 'B schreibt nicht für A');
  perform tests.expect_error(format('select * from public.value_match(%L, %L)', a, b), 'permission denied', 'App darf nicht rechnen');
  update public.value_answers set importance = 'low' where user_id = a;  -- trifft nichts
  perform tests.as_user(a);
  perform tests.expect_eq((select importance::text from public.value_answers where question_id = 1), 'important', 'unverändert');
  perform tests.expect_error(format($q$update public.value_answers set user_id = %L where user_id = %L$q$, b, a), 'permission denied', 'Besitzer nicht änderbar');
  perform tests.as_anon();
  perform tests.expect_error('select * from public.value_answers', 'permission denied', 'Besucher gesperrt');
  perform tests.expect_error('select * from public.value_questions', 'permission denied', 'Besucher sehen keine Fragen');
end $$;

-- TEST: Werte: Konto löschen entfernt auch die Antworten
do $$
declare a uuid := tests.registered('41790000082', 'female');
begin
  perform tests.answer(a, 1::smallint, 0::smallint, '{0}');
  delete from auth.users where id = a;
  perform tests.expect_eq((select count(*) from public.value_answers where user_id = a), 0::bigint, 'Antworten gelöscht');
end $$;
