-- Sicherheits-Check (Etappe 2.6): allgemeine Regeln für die GANZE Datenbank.
-- Diese Tests prüfen nicht einzelne Tabellen, sondern alle – so fällt eine
-- neue, ungeschützte Tabelle in einer späteren Etappe sofort auf.

-- TEST: Sicherheit: Jede Tabelle im öffentlichen Bereich hat RLS aktiv
do $$
declare v text;
begin
  select string_agg(c.relname, ', ') into v
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
  if v is not null then raise exception 'TEST FEHLGESCHLAGEN: Tabellen ohne RLS: %', v; end if;
end $$;

-- TEST: Sicherheit: Keine Ansichten (Views) im öffentlichen Bereich, die RLS umgehen könnten
do $$
declare v text;
begin
  select string_agg(c.relname, ', ') into v
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('v', 'm')
     and not coalesce('security_invoker=true' = any(c.reloptions), false);
  if v is not null then raise exception 'TEST FEHLGESCHLAGEN: Views ohne security_invoker: %', v; end if;
end $$;

-- TEST: Sicherheit: Besucher ohne Anmeldung dürfen nur die Einstellungen lesen, sonst nichts
do $$
declare v text;
begin
  select string_agg(table_name || ':' || privilege_type, ', ') into v
    from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
     and not (table_name = 'app_config' and privilege_type = 'SELECT');
  if v is not null then raise exception 'TEST FEHLGESCHLAGEN: Besucher haben Rechte: %', v; end if;
end $$;

-- TEST: Sicherheit: Angemeldete dürfen nur, was ausdrücklich erlaubt ist (Liste der Schreibrechte)
do $$
declare v text;
begin
  select string_agg(table_name || ':' || privilege_type, ', ') into v
    from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'authenticated' and privilege_type <> 'SELECT'
     and (table_name, privilege_type) not in (('value_answers', 'INSERT'), ('value_answers', 'DELETE'));
  if v is not null then raise exception 'TEST FEHLGESCHLAGEN: unerwartete Schreibrechte: %', v; end if;
  -- Änderbare Spalten: nur die Liste aus den Migrationen
  select string_agg(table_name || '.' || column_name, ', ') into v
    from information_schema.column_privileges
   where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'UPDATE'
     and column_name in ('id', 'user_id', 'gender', 'birthdate', 'is_gold', 'verified_level', 'is_ghost',
                         'market', 'phone', 'created_at', 'moderation_status', 'path_full', 'path_blur', 'question_id');
  if v is not null then raise exception 'TEST FEHLGESCHLAGEN: geschützte Spalten änderbar: %', v; end if;
end $$;

-- TEST: Sicherheit: Funktionen mit erweiterten Rechten haben einen festen Suchpfad und sind für Besucher gesperrt
do $$
declare v text;
begin
  select string_agg(p.proname, ', ') into v
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
          or has_function_privilege('anon', p.oid, 'execute'));
  if v is not null then raise exception 'TEST FEHLGESCHLAGEN: unsichere SECURITY-DEFINER-Funktionen: %', v; end if;
end $$;

-- TEST: Sicherheit: Alle Foto-Ablagen sind privat
do $$
begin
  perform tests.expect_eq((select count(*) from storage.buckets where public), 0::bigint, 'keine öffentliche Ablage');
end $$;

-- TEST: Sicherheit: Nutzer A sieht von Nutzer B nichts – Profil, private Angaben, Zustimmungen, Fotos, Dateien, Werte
do $$
declare a uuid := tests.registered('41790000091', 'female');
        b uuid := tests.registered('41790000092', 'male');
begin
  perform tests.add_photo(b);
  perform tests.answer(b, 1::smallint, 0::smallint, '{0}', 'dealbreaker');
  update public.private_details set mahr_note = null where user_id = b;
  perform tests.as_user(a);
  perform tests.expect_eq((select count(*) from public.profiles where id = b), 0::bigint, 'Profil von B');
  perform tests.expect_eq((select count(*) from public.private_details where user_id = b), 0::bigint, 'Telefon von B');
  perform tests.expect_eq((select count(*) from public.consents where user_id = b), 0::bigint, 'Zustimmungen von B');
  perform tests.expect_eq((select count(*) from public.photos where user_id = b), 0::bigint, 'Fotos von B');
  perform tests.expect_eq((select count(*) from storage.objects where name like b::text || '/%'), 0::bigint, 'Dateien von B');
  perform tests.expect_eq((select count(*) from public.value_answers where user_id = b), 0::bigint, 'Werte von B');
  -- Auch nicht über die Pflichtfeld-Prüfung oder die Foto-Prüfung
  perform tests.expect_eq((select private.can_view_photo('photos-full', path_full) from public.photos where user_id = a limit 1), null::boolean, 'A hat kein Foto');
  perform tests.expect_eq(private.can_view_photo('photos-full', (b::text || '/x.jpg')), false, 'Foto-Prüfung für B-Pfad');
end $$;

-- TEST: Sicherheit: Nutzer A kann bei Nutzer B nichts ändern oder löschen
do $$
declare a uuid := tests.registered('41790000093', 'female');
        b uuid := tests.registered('41790000094', 'male');
        n integer;
begin
  perform tests.answer(b, 1::smallint, 0::smallint, '{0}');
  perform tests.as_user(a);
  update public.profiles set about = 'gehackt' where id = b; get diagnostics n = row_count;
  perform tests.expect_eq(n, 0, 'Profil von B ändern');
  update public.private_details set mahr_note = 'x' where user_id = b; get diagnostics n = row_count;
  perform tests.expect_eq(n, 0, 'private Angaben von B ändern');
  update public.value_answers set importance = 'low' where user_id = b; get diagnostics n = row_count;
  perform tests.expect_eq(n, 0, 'Werte von B ändern');
  delete from public.value_answers where user_id = b; get diagnostics n = row_count;
  perform tests.expect_eq(n, 0, 'Werte von B löschen');
  perform tests.as_admin();
  perform tests.expect_eq((select about from public.profiles where id = b), null::text, 'B unverändert');
  perform tests.expect_eq((select count(*) from public.value_answers where user_id = b), 1::bigint, 'Werte von B noch da');
end $$;

-- TEST: Sicherheit: Niemand gibt sich selbst Gold, Verifizierung, Ghost, Markt oder ändert Geschlecht, Geburtsdatum, Telefon
do $$
declare a uuid := tests.registered('41790000095', 'female');
        s text;
begin
  perform tests.as_user(a);
  foreach s in array array[
    'update public.profiles set is_gold = true',
    'update public.profiles set verified_level = 3',
    'update public.profiles set is_ghost = true',
    $q$update public.profiles set market = 'CH'$q$,
    $q$update public.profiles set gender = 'male'$q$,
    $q$update public.profiles set birthdate = '2015-01-01'$q$,
    $q$update public.private_details set phone = '41790000000'$q$,
    $q$update public.photos set moderation_status = 'approved'$q$,
    $q$insert into public.consents (user_id, kind, version) values (auth.uid(), 'terms', 'x')$q$
  ] loop
    perform tests.expect_error(s, 'permission denied', s);
  end loop;
end $$;

-- TEST: Sicherheit: Upload-Zähler ist nur für den Server, die Foto-Prüfung nicht über die Schnittstelle aufrufbar
do $$
declare a uuid := tests.registered('41790000096', 'female');
begin
  perform tests.as_user(a);
  perform tests.expect_error('select count(*) from public.photo_upload_log', 'permission denied', 'App liest Zähler nicht');
  perform tests.expect_error(format('insert into public.photo_upload_log (user_id) values (%L)', a), 'permission denied', 'App schreibt Zähler nicht');
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'can_view_photo'), 0::bigint, 'nicht mehr im öffentlichen Bereich');
  execute 'set local role service_role';
  insert into public.photo_upload_log (user_id) values (a);
  perform tests.expect_eq((select count(*) from public.photo_upload_log where user_id = a), 1::bigint, 'Server zählt');
  execute 'reset role';
end $$;
