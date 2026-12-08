-- Etappe 4.5: Push-Nachrichten
-- * push_tokens: Geräte-Adressen (Expo Push Token) pro Person, mit Gerätesprache. Nur der Server liest sie.
-- * Profil: push_enabled (Benachrichtigungen an/aus), push_preview (Vorschau mit Name und Text; Standard aus).
-- * Neue Nachricht / neuer Match → Eintrag in private.push_outbox → Serverfunktion «push» (über pg_net).
--   Höchstens 1 Benachrichtigung pro Chat und Minute. Nur wenn der Chat offen ist (nicht beendet/blockiert/gesperrt).
-- * Die Serverfunktion prüft ein geheimes Passwort (im Vault, nie im Code).

create extension if not exists pg_net;

alter table public.profiles
  add column push_enabled boolean not null default true,
  add column push_preview boolean not null default false;
grant update (push_enabled, push_preview) on public.profiles to authenticated;

create table public.push_tokens (
  token      text primary key check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  platform   text not null check (platform in ('ios', 'android')),
  language   text not null check (language in ('de', 'en', 'fr', 'tr', 'ar', 'ur', 'id')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
grant select, delete on public.push_tokens to service_role;

-- Gerät anmelden. Ein Gerät gehört immer der zuletzt angemeldeten Person; höchstens 5 Geräte pro Person.
create function public.register_push_token(p_token text, p_platform text, p_language text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'not_authenticated';
  end if;
  if p_language not in ('de', 'en', 'fr', 'tr', 'ar', 'ur', 'id') then p_language := 'en'; end if;
  insert into public.push_tokens (token, user_id, platform, language, updated_at)
  values (p_token, v_uid, p_platform, p_language, clock_timestamp())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, language = excluded.language, updated_at = clock_timestamp();
  delete from public.push_tokens
   where user_id = v_uid
     and token not in (select token from public.push_tokens where user_id = v_uid order by updated_at desc, token limit 5);
end $$;
revoke all on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;

-- Gerät abmelden (beim Abmelden aus der App). Nur das eigene.
create function public.unregister_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.unregister_push_token(text) to authenticated;

-- ---------------------------------------------------------------
-- Ausgang: was verschickt wurde (für die Minuten-Grenze und zur Nachverfolgung)
-- ---------------------------------------------------------------
create table private.push_outbox (
  id           bigint generated always as identity primary key,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  match_id     uuid not null references public.matches (id) on delete cascade,
  kind         text not null check (kind in ('message', 'voice', 'match')),
  created_at   timestamptz not null default now()
);
create index push_outbox_recent_idx on private.push_outbox (recipient_id, match_id, created_at desc);

-- Geheimes Passwort für den Aufruf der Serverfunktion und ihre Adresse (im Vault, nicht im Code)
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_hook_secret', 'Passwort Datenbank → Serverfunktion push');
select vault.create_secret('https://ftqwvcghdjifdwbmqxvb.supabase.co/functions/v1/push', 'push_hook_url', 'Adresse der Serverfunktion push');

-- Die Serverfunktion prüft das Passwort hiermit (nur Server-Rolle)
create function public.push_hook_valid(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'push_hook_secret' and decrypted_secret = p_secret);
$$;
revoke all on function public.push_hook_valid(text) from public, anon, authenticated;
grant execute on function public.push_hook_valid(text) to service_role;

-- Entscheidet, ob benachrichtigt wird, und stösst den Versand an.
-- Gibt true zurück, wenn eine Benachrichtigung unterwegs ist (für Tests).
create function private.queue_push(p_recipient uuid, p_match uuid, p_kind text, p_sender uuid, p_text text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  r public.profiles;
  v_name text;
  v_preview text;
begin
  select * into r from public.profiles where id = p_recipient;
  if r.id is null or not r.push_enabled then return false; end if;
  -- Nur in offenen Chats (aktiv, nicht blockiert, beide Konten aktiv)
  if private.chat_partner(p_match, p_recipient) is distinct from p_sender then return false; end if;
  -- Hat die Person überhaupt ein Gerät angemeldet?
  if not exists (select 1 from public.push_tokens where user_id = p_recipient) then return false; end if;
  -- Höchstens 1 Benachrichtigung pro Chat und Minute
  if exists (select 1 from private.push_outbox o
              where o.recipient_id = p_recipient and o.match_id = p_match
                and o.created_at > now() - interval '1 minute') then
    return false;
  end if;

  insert into private.push_outbox (recipient_id, match_id, kind) values (p_recipient, p_match, p_kind);

  if r.push_preview then
    select first_name into v_name from public.profiles where id = p_sender;
    v_preview := case when p_text is null then null
                      when char_length(p_text) > 80 then left(p_text, 79) || '…'
                      else p_text end;
  end if;

  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_secret')),
    body    := jsonb_build_object(
                 'recipient', p_recipient, 'match', p_match, 'kind', p_kind,
                 'name', v_name, 'text', v_preview),
    timeout_milliseconds := 5000
  );
  return true;
end $$;
revoke all on function private.queue_push(uuid, uuid, text, uuid, text) from public, anon, authenticated;

-- Neue Nachricht → Gegenüber benachrichtigen (ausgeblendete Nachrichten ohne Text)
create function private.on_message_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_other uuid := private.chat_partner(new.match_id, new.sender_id);
begin
  if v_other is not null then
    perform private.queue_push(v_other, new.match_id,
      case when new.type = 'voice' then 'voice' else 'message' end,
      new.sender_id,
      case when new.type = 'text' and new.hidden_kind is null then new.body end);
  end if;
  return null;
end $$;

create trigger messages_push after insert on public.messages
  for each row execute function private.on_message_push();

-- Neuer Match → die andere Person benachrichtigen (wer gerade Interesse gezeigt hat, sieht es schon in der App)
create function private.on_match_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_other uuid;
begin
  if new.status <> 'active' or v_actor is null or v_actor not in (new.user_a, new.user_b) then return null; end if;
  v_other := case when new.user_a = v_actor then new.user_b else new.user_a end;
  perform private.queue_push(v_other, new.id, 'match', v_actor, null);
  return null;
end $$;

create trigger matches_push after insert on public.matches
  for each row execute function private.on_match_push();
