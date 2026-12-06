-- Hilfsfunktionen für die Datenbank-Tests. Sie werden in jedem Test neu
-- angelegt und mit der Transaktion wieder entfernt.
create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Testperson anlegen (Telefon bestätigt, ausser p_confirmed = false)
create function tests.new_user(p_phone text, p_confirmed boolean default true) returns uuid
language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, phone, phone_confirmed_at, aud, role)
  values (v_id, p_phone, case when p_confirmed then now() end, 'authenticated', 'authenticated');
  return v_id;
end $$;

-- Ab jetzt als diese Person handeln (wie die App mit ihrem Login)
create function tests.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Ab jetzt als nicht angemeldeter Besucher handeln
create function tests.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;

-- Zurück zur Test-Verwaltung (volle Rechte)
create function tests.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Registrierte Person mit Profil anlegen
create function tests.registered(p_phone text, p_gender public.gender, p_birthdate date default date '1995-05-05')
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  v_id := tests.new_user(p_phone);
  perform tests.as_user(v_id);
  perform public.complete_registration(p_gender, p_birthdate, array['terms', 'privacy', 'faith_data']::public.consent_kind[]);
  perform tests.as_admin();
  return v_id;
end $$;

-- Erwartet, dass ein SQL-Befehl mit einem bestimmten Fehler scheitert
create function tests.expect_error(p_sql text, p_pattern text, p_msg text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'TEST FEHLGESCHLAGEN: % (Befehl lief ohne Fehler durch)', p_msg;
exception when others then
  if sqlerrm like 'TEST FEHLGESCHLAGEN%' then raise; end if;
  if sqlerrm !~* p_pattern then
    raise exception 'TEST FEHLGESCHLAGEN: % (falscher Fehler: %)', p_msg, sqlerrm;
  end if;
end $$;

-- Erwartet einen bestimmten Wert
create function tests.expect_eq(p_actual anyelement, p_expected anyelement, p_msg text) returns void
language plpgsql as $$
begin
  if p_actual is distinct from p_expected then
    raise exception 'TEST FEHLGESCHLAGEN: % (erwartet %, erhalten %)', p_msg, p_expected, p_actual;
  end if;
end $$;

-- Foto anlegen wie die Serverfunktion (Eintrag + beide Dateien), gibt die Foto-ID zurück
create function tests.add_photo(p_user uuid, p_status public.photo_status default 'pending') returns uuid
language plpgsql as $$
declare v_id uuid := gen_random_uuid();
        v_pos smallint;
begin
  select coalesce(max(position) + 1, 0) into v_pos from public.photos where user_id = p_user;
  insert into public.photos (id, user_id, path_full, path_blur, position, moderation_status)
  values (v_id, p_user, p_user || '/' || v_id || '.jpg', p_user || '/' || v_id || '.jpg', v_pos, p_status);
  insert into storage.objects (bucket_id, name) values
    ('photos-full', p_user || '/' || v_id || '.jpg'),
    ('photos-blur', p_user || '/' || v_id || '.jpg');
  return v_id;
end $$;

-- Antwort im Werte-Fragebogen setzen (als Verwaltung)
create function tests.answer(p_user uuid, p_q smallint, p_answer smallint, p_accepted smallint[], p_imp public.value_importance default 'important')
returns void language sql as $$
  insert into public.value_answers (user_id, question_id, answer, accepted, importance)
  values (p_user, p_q, p_answer, p_accepted, p_imp)
  on conflict (user_id, question_id) do update set answer = excluded.answer, accepted = excluded.accepted, importance = excluded.importance;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;
