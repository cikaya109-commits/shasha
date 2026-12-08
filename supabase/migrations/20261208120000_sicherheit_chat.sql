-- Etappe 4.7: Sicherheits-Fixes Chat und Sprachnachrichten
-- 1. Unsichtbare Zeichen umgehen den Kontakt-Filter nicht mehr (Chat und Profiltexte)
-- 2. Sprachnachrichten nur noch über die Serverfunktion «voice»: kurze Links, Prüfung nach Blockieren
-- 3. Keine verwaisten Dateien mehr; strengere Bremse für Sprachnachrichten
-- 4. Dateiinhalt wird in der Serverfunktion geprüft (echte Audiodatei)
-- 5. Filter erkennt mehr Umschreibungen (at/dot, Ziffern als Wörter, O/l statt 0/1, Instagram & Co.)
-- 7. Tagesgrenze: höchstens 500 Nachrichten pro Person in 24 Stunden

-- ---------------------------------------------------------------
-- 1. Unsichtbare Zeichen
-- ---------------------------------------------------------------
-- Zum Speichern: entfernt unsichtbare Zeichen und Richtungs-Tricks, besondere Leerzeichen → normales.
-- Bleiben: ZWNJ (Urdu/Persisch), ZWJ und Varianten-Wähler (Emojis), LRM/RLM.
create function private.clean_text(p_text text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
           regexp_replace(p_text, '[   -     　]', ' ', 'g'),
           '[­͏؜ᅟᅠ឴឵᠋-᠏​‪-‮⁠-⁤⁦-⁩⁪-⁯ㅤ﻿ﾠ]',
           '', 'g')
$$;

-- Zum Prüfen: zusätzlich alle übrigen unsichtbaren Zeichen weg
create function private.strip_invisible(p_text text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(private.clean_text(p_text), '[‌-‏︀-️]', '', 'g')
$$;

-- ---------------------------------------------------------------
-- 5. Kontakt-Erkennung, erweitert
-- ---------------------------------------------------------------
create or replace function private.contact_kind(p_text text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  t text;
  words text;
  m text[];
  run text;
  tok text;
  word text;
  num constant jsonb := '{
    "null":0,"eins":1,"ein":1,"eine":1,"zwei":2,"zwo":2,"drei":3,"vier":4,"fünf":5,"fuenf":5,"sechs":6,"sieben":7,"acht":8,"neun":9,
    "zero":0,"one":1,"two":2,"three":3,"four":4,"five":5,"six":6,"seven":7,"eight":8,"nine":9,
    "zéro":0,"un":1,"deux":2,"trois":3,"quatre":4,"cinq":5,"sept":7,"huit":8,"neuf":9,
    "sıfır":0,"sifir":0,"bir":1,"iki":2,"üç":3,"uc":3,"dört":4,"dort":4,"beş":5,"bes":5,"altı":6,"alti":6,"yedi":7,"sekiz":8,"dokuz":9,
    "nol":0,"satu":1,"dua":2,"tiga":3,"empat":4,"lima":5,"enam":6,"tujuh":7,"delapan":8,"sembilan":9
  }';
  apps constant text := '(instagram|insta|ig|snapchat|snap|telegram|tg|whatsapp|signal|tiktok|facebook|fb|discord|viber|wechat)';
  apps_long constant text := '(instagram|insta|snapchat|snap|telegram|whatsapp|signal|tiktok|facebook|discord|viber|wechat)';
begin
  if p_text is null or btrim(p_text) = '' then return null; end if;

  -- Unsichtbares weg; arabische, persische und breite Ziffern sowie breite Zeichen vereinheitlichen
  t := lower(translate(private.strip_invisible(p_text),
    '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９＠．',
    '012345678901234567890123456789@.'));

  -- E-Mail, auch verschleiert: name (at) mail (dot) com, name at mail dot com, bekannte Anbieter
  if t ~ '[a-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\{at\})\s*[a-z0-9-]+(\.|\s*\(dot\)\s*|\s*\[dot\]\s*|\s*\(punkt\)\s*)[a-z]{2,}'
     or t ~ '[a-z0-9._%+-]+\s+(at|ät)\s+[a-z0-9-]+\s*(\.|\s(dot|punkt|point|nokta|titik)\s)\s*[a-z]{2,}'
     or t ~ '\m(gmail|googlemail|hotmail|yahoo|icloud|gmx|bluewin|protonmail|yandex)\M' then
    return 'email';
  end if;

  -- Links und Profil-Namen
  if t ~ '(https?://|www\.|wa\.me/|t\.me/)'
     or t ~ '\m[a-z0-9-]{2,}\.(com|net|org|ch|de|io|app|info|ly|gg|pk|ae|uk|tv|xyz|online|site|shop|biz|link|fr|tr|nl)\M'
     or t ~ '(^|[\s(])@[a-z0-9_.]{3,}' then
    return 'link';
  end if;

  -- Namen bei Instagram & Co.: «insta: amina», «snap amina92», «amina_92 auf instagram»
  if t ~ ('\m' || apps || '\M\s*@\s*[a-z0-9_.]{3,}')
     or t ~ ('\m' || apps || '\M\s*[:=]\s*@?[a-z0-9_.]{3,}\s*([.!]\s*)?($|\n)')
     or t ~ ('\m' || apps || '\M\s*[:=]\s*@?[a-z0-9_.]*[0-9_.][a-z0-9_.]*[a-z0-9]')
     or t ~ ('\m' || apps_long || '\M\s+@?[a-z0-9_.]*[0-9_.][a-z0-9_.]*[a-z0-9]')
     or t ~ ('[a-z0-9_.]*[a-z][a-z0-9_.]*[0-9_][a-z0-9_.]*\s+(auf|on|bei|sur|in|im|di|da|en)\s+' || apps_long || '\M') then
    return 'link';
  end if;

  -- Ziffern als Wörter («null sieben neun …») in Ziffern umwandeln
  words := '';
  foreach tok in array regexp_split_to_array(t, '\s+') loop
    word := btrim(tok, ',.;:!?()-');
    words := words || ' ' || coalesce(num ->> word, tok);
  end loop;

  -- Telefonnummer: mindestens 8 Ziffern, auch mit Leerzeichen, Punkt, Strich, Klammern
  foreach run in array array[t, words] loop
    for m in select regexp_matches(run, '\+?[0-9][0-9 ().\-/]{6,}[0-9]', 'g') loop
      if length(regexp_replace(m[1], '[^0-9]', '', 'g')) >= 8
         and m[1] !~ '^\s*(19|20)[0-9]{2}\s*[-/]\s*(19|20)[0-9]{2}\s*$'
         and m[1] !~ '^\s*[0-9]{1,2}[./][0-9]{1,2}[./]((19|20)[0-9]{2}|[0-9]{2})\s*$' then
        return 'phone';
      end if;
    end loop;
  end loop;

  -- Buchstaben statt Ziffern: O/o → 0, l/i/| → 1 (nur wenn schon mindestens 5 echte Ziffern drin sind)
  for m in select regexp_matches(t, '\+?[0-9oil|][0-9oil| ().\-/]{6,}[0-9oil|]', 'g') loop
    run := translate(m[1], 'oil|', '0111');
    if m[1] ~ '[0-9][oil|]|[oil|][0-9]'
       and length(regexp_replace(m[1], '[^0-9]', '', 'g')) >= 5
       and length(regexp_replace(run, '[^0-9]', '', 'g')) >= 8
       and run !~ '^\s*(19|20)[0-9]{2}\s*[-/]\s*(19|20)[0-9]{2}\s*$'
       and run !~ '^\s*[0-9]{1,2}[./][0-9]{1,2}[./]((19|20)[0-9]{2}|[0-9]{2})\s*$' then
      return 'phone';
    end if;
  end loop;

  return null;
end $$;

revoke all on function private.contact_kind(text) from public;

-- Profiltexte: unsichtbare Zeichen beim Speichern entfernen, dann prüfen
create or replace function private.check_profile_texts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  f text;
  v text;
  fix jsonb := '{}';
begin
  foreach f in array array['first_name', 'city', 'job', 'education', 'about', 'ideal_partner'] loop
    v := to_jsonb(new) ->> f;
    if v is not null and private.clean_text(v) <> v then
      fix := fix || jsonb_build_object(f, private.clean_text(v));
    end if;
    if private.contact_kind(v) is not null then
      raise exception 'contact_not_allowed' using errcode = 'check_violation', detail = f;
    end if;
  end loop;
  if fix <> '{}' then
    new := jsonb_populate_record(new, fix);
  end if;
  return new;
end $$;

create or replace function private.check_mahr_text() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.contact_kind(new.mahr_note) is not null then
    raise exception 'contact_not_allowed' using errcode = 'check_violation', detail = 'mahr_note';
  end if;
  new.mahr_note := private.clean_text(new.mahr_note);
  return new;
end $$;

-- ---------------------------------------------------------------
-- 7. Bremsen (gemeinsam für Text und Sprache)
-- ---------------------------------------------------------------
create function private.message_limit(p_uid uuid, p_voice boolean) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when (select count(*) from public.messages
           where sender_id = p_uid and created_at > clock_timestamp() - interval '1 minute') >= 20 then 'too_many_messages'
    when (select count(*) from public.messages
           where sender_id = p_uid and created_at > clock_timestamp() - interval '24 hours') >= 500 then 'daily_limit'
    when p_voice and (select count(*) from public.messages
           where sender_id = p_uid and type = 'voice' and created_at > clock_timestamp() - interval '10 minutes') >= 10 then 'too_many_messages'
    when p_voice and (select count(*) from public.messages
           where sender_id = p_uid and type = 'voice' and created_at > clock_timestamp() - interval '24 hours') >= 100 then 'daily_limit'
  end
$$;
revoke all on function private.message_limit(uuid, boolean) from public, anon;

-- Text senden: unsichtbare Zeichen weg, Tagesgrenze
create or replace function public.send_message(p_match uuid, p_body text)
returns setof public.messages
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  v_body  text := btrim(private.clean_text(coalesce(p_body, '')));
  v_kind  text;
  v_count integer;
  v_limit text;
begin
  perform pg_advisory_xact_lock(hashtext('chat:' || p_match::text));

  if private.chat_partner(p_match, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if btrim(private.strip_invisible(v_body)) = '' then
    raise exception 'empty_message' using errcode = 'check_violation';
  end if;
  if char_length(v_body) > 500 then
    raise exception 'message_too_long' using errcode = 'check_violation';
  end if;
  v_limit := private.message_limit(v_uid, false);
  if v_limit is not null then
    raise exception '%', v_limit using errcode = 'check_violation';
  end if;

  -- In den ersten 3 eigenen Nachrichten keine Telefonnummern, E-Mails, Links
  select count(*) into v_count from public.messages where match_id = p_match and sender_id = v_uid;
  if v_count < 3 then
    v_kind := private.contact_kind(v_body);
  end if;

  return query
    insert into public.messages (match_id, sender_id, type, body, hidden_kind)
    values (p_match, v_uid, 'text', case when v_kind is null then v_body end, v_kind)
    returning *;
end $$;

-- ---------------------------------------------------------------
-- 2./3./4. Sprachnachrichten nur über die Serverfunktion «voice»
-- ---------------------------------------------------------------
-- Die App darf nicht mehr selbst hochladen und keine Links mehr erzeugen
drop policy voice_upload on storage.objects;
drop policy voice_read on storage.objects;
drop function private.voice_upload_ok(text);
drop function private.voice_read_ok(text);
drop function public.send_voice_message(uuid, text, integer);

-- Darf diese Person jetzt eine Sprachnachricht in diesem Match senden? null = ja, sonst Fehlercode
create function public.voice_can_send(p_sender uuid, p_match uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_sender is null or p_match is null
     or not exists (select 1 from public.profiles where id = p_sender and account_status = 'active')
     or private.chat_partner(p_match, p_sender) is null then
    return 'not_available';
  end if;
  return private.message_limit(p_sender, true);
end $$;

-- Nach dem Hochladen (durch die Serverfunktion) als Nachricht speichern
create function public.voice_send(p_sender uuid, p_match uuid, p_path text, p_duration integer)
returns setof public.messages
language plpgsql security definer set search_path = '' as $$
declare v_err text;
begin
  perform pg_advisory_xact_lock(hashtext('chat:' || p_match::text));
  v_err := public.voice_can_send(p_sender, p_match);
  if v_err is not null then
    raise exception '%', v_err using errcode = 'check_violation';
  end if;
  if p_duration is null or p_duration < 1 or p_duration > 60 then
    raise exception 'invalid_duration' using errcode = 'check_violation';
  end if;
  if private.voice_match(p_path) is distinct from p_match
     or split_part(p_path, '/', 2) <> p_sender::text
     or not exists (select 1 from storage.objects o where o.bucket_id = 'voice' and o.name = p_path)
     or exists (select 1 from public.messages m where m.audio_path = p_path) then
    raise exception 'invalid_audio' using errcode = 'check_violation';
  end if;

  return query
    insert into public.messages (match_id, sender_id, type, audio_path, duration_s)
    values (p_match, p_sender, 'voice', p_path, p_duration)
    returning *;
end $$;

-- Welche dieser Dateien darf diese Person abspielen? (beide im aktiven Match, nicht blockiert, gesendet)
create function public.voice_access(p_viewer uuid, p_paths text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct m.audio_path
    from unnest(coalesce(p_paths, '{}')) as p(path)
    join public.messages m on m.audio_path = p.path and m.type = 'voice'
   where p_viewer is not null
     and private.chat_partner(m.match_id, p_viewer) is not null
$$;

-- Dateien ohne Nachricht, älter als 1 Stunde (zum Aufräumen)
create function public.voice_orphans(p_limit integer) returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
   where o.bucket_id = 'voice' and o.created_at < now() - interval '1 hour'
     and not exists (select 1 from public.messages m where m.audio_path = o.name)
   order by o.created_at
   limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

revoke all on function public.voice_can_send(uuid, uuid) from public, anon, authenticated;
revoke all on function public.voice_send(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.voice_access(uuid, text[]) from public, anon, authenticated;
revoke all on function public.voice_orphans(integer) from public, anon, authenticated;
grant execute on function public.voice_can_send(uuid, uuid) to service_role;
grant execute on function public.voice_send(uuid, uuid, text, integer) to service_role;
grant execute on function public.voice_access(uuid, text[]) to service_role;
grant execute on function public.voice_orphans(integer) to service_role;
