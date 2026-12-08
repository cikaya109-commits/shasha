-- Etappe 4.3: Sprachnachrichten (höchstens 60 Sekunden)
-- Datei: private Ablage «voice», Pfad <match_id>/<absender_id>/<zufalls-id>.<endung>
-- Hochladen: nur in eigene aktive Matches, nur in den eigenen Ordner, mit Bremse.
-- Abspielen: nur die zwei Personen des Matches, und nur Dateien, die wirklich als Nachricht gesendet wurden.
-- Links zum Abspielen sind kurz gültig (die App fordert 5 Minuten an).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', false, 1572864,  -- 1,5 MB reicht für 60 s bei 64 kbit/s mit Reserve
        array['audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/webm', 'audio/ogg'])
on conflict (id) do nothing;

-- Match-ID aus dem Pfad (null, wenn der Pfad nicht passt)
create function private.voice_match(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(m4a|mp4|aac|webm|ogg)$'
    then split_part(p_name, '/', 1)::uuid
  end
$$;

-- Darf hochgeladen werden? Eigener Ordner, aktiver Match, höchstens 30 Dateien in 10 Minuten
create function private.voice_upload_ok(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_match uuid := private.voice_match(p_name);
begin
  if v_uid is null or v_match is null then return false; end if;
  if split_part(p_name, '/', 2) <> v_uid::text then return false; end if;
  if private.chat_partner(v_match, v_uid) is null then return false; end if;
  if (select account_status from public.profiles where id = v_uid) <> 'active' then return false; end if;
  return (select count(*) from storage.objects o
           where o.bucket_id = 'voice' and o.owner_id = v_uid::text
             and o.created_at > now() - interval '10 minutes') < 30;
end $$;

-- Darf abgespielt werden? Person im aktiven Match und die Datei gehört zu einer gesendeten Nachricht
create function private.voice_read_ok(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and private.voice_match(p_name) is not null
     and private.chat_partner(private.voice_match(p_name), auth.uid()) is not null
     and exists (select 1 from public.messages m
                  where m.match_id = private.voice_match(p_name) and m.audio_path = p_name and m.type = 'voice')
$$;

revoke all on function private.voice_match(text) from public, anon;
revoke all on function private.voice_upload_ok(text) from public, anon;
revoke all on function private.voice_read_ok(text) from public, anon;
grant execute on function private.voice_match(text) to authenticated;
grant execute on function private.voice_upload_ok(text) to authenticated;
grant execute on function private.voice_read_ok(text) to authenticated;

create policy voice_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'voice' and private.voice_upload_ok(name));

create policy voice_read on storage.objects
  for select to authenticated
  using (bucket_id = 'voice' and private.voice_read_ok(name));
-- Bewusst keine Regeln für update/delete: hochgeladene Dateien kann niemand austauschen.

-- Eine Datei gehört zu höchstens einer Nachricht
create unique index messages_audio_path_idx on public.messages (audio_path) where audio_path is not null;

-- ---------------------------------------------------------------
-- Sprachnachricht senden (nach dem Hochladen)
-- ---------------------------------------------------------------
create function public.send_voice_message(p_match uuid, p_path text, p_duration integer)
returns setof public.messages
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  perform pg_advisory_xact_lock(hashtext('chat:' || p_match::text));

  if private.chat_partner(p_match, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if p_duration is null or p_duration < 1 or p_duration > 60 then
    raise exception 'invalid_duration' using errcode = 'check_violation';
  end if;
  if private.voice_match(p_path) is distinct from p_match
     or split_part(p_path, '/', 2) <> v_uid::text
     or not exists (select 1 from storage.objects o
                     where o.bucket_id = 'voice' and o.name = p_path and o.owner_id = v_uid::text)
     or exists (select 1 from public.messages m where m.audio_path = p_path) then
    raise exception 'invalid_audio' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.messages
       where sender_id = v_uid and created_at > clock_timestamp() - interval '1 minute') >= 20 then
    raise exception 'too_many_messages' using errcode = 'check_violation';
  end if;

  return query
    insert into public.messages (match_id, sender_id, type, audio_path, duration_s)
    values (p_match, v_uid, 'voice', p_path, p_duration)
    returning *;
end $$;

revoke all on function public.send_voice_message(uuid, text, integer) from public, anon;
grant execute on function public.send_voice_message(uuid, text, integer) to authenticated;
