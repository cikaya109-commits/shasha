-- Konto löschen (Etappe 7.1)
-- 1. Wer sein Konto löscht, ist sofort für alle unsichtbar. Matches, Chats, Interesse und
--    Vorschläge verschwinden sofort (auch bei den anderen).
-- 2. 30 Tage lang kann man es sich anders überlegen (wieder anmelden → «Konto behalten»).
-- 3. Danach löscht die Serverfunktion «account-purge» (stündlich) alles endgültig:
--    Anmeldung, Profil, Fotos, Sprachnachrichten, Antworten.
-- 4. Nummern-Sperre nach Verstössen (Entscheid: höchstens 2 Möglichkeiten):
--    Wird ein Konto gesperrt, merkt sich der Server NUR einen unlesbaren Fingerabdruck der
--    Handynummer (HMAC mit geheimem Schlüssel im Vault) und zählt die Sperren.
--    1 Sperre → Neuanmeldung mit Warnung «letzte Chance».  2 Sperren → Nummer dauerhaft gesperrt.
--    Normale Konten hinterlassen keinen Fingerabdruck.

insert into public.app_config (key, value) values ('deletion_grace_days', '30')
on conflict (key) do nothing;

alter table public.profiles
  add column deletion_requested_at timestamptz,          -- Löschung beantragt (null = normal)
  add column last_chance           boolean not null default false,  -- Neuanmeldung nach 1 Sperre
  add column last_chance_seen_at   timestamptz;          -- Warnung gelesen («Verstanden»)

-- Die App darf diese Felder lesen (eigenes Profil), aber nicht ändern (nur über die Funktionen unten)

-- ---------------------------------------------------------------
-- Fingerabdruck der Handynummer
-- ---------------------------------------------------------------
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'phone_pepper',
                           'Geheimer Schlüssel für den Fingerabdruck gesperrter Handynummern');

create table private.phone_strikes (
  phone_hash text primary key,
  strikes    smallint not null check (strikes >= 1),
  updated_at timestamptz not null default now()
);
revoke all on private.phone_strikes from public, anon, authenticated;

create function private.strike_hash(p_phone text) returns text
language sql stable security definer set search_path = '' as $$
  select encode(extensions.hmac(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'),
                                (select decrypted_secret from vault.decrypted_secrets where name = 'phone_pepper'),
                                'sha256'), 'hex')
$$;
revoke all on function private.strike_hash(text) from public, anon, authenticated;

create function private.phone_strike_count(p_phone text) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select strikes from private.phone_strikes where phone_hash = private.strike_hash(p_phone)), 0)
$$;
revoke all on function private.phone_strike_count(text) from public, anon, authenticated;

-- Sperre zählt +1, Entsperren (Irrtum) −1
create function private.count_phone_strike() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_phone text := (select phone from auth.users where id = new.id);
        v_hash  text;
begin
  if v_phone is null or v_phone = '' then return null; end if;
  v_hash := private.strike_hash(v_phone);
  if old.account_status = 'active' and new.account_status = 'banned' then
    insert into private.phone_strikes (phone_hash, strikes) values (v_hash, 1)
    on conflict (phone_hash) do update set strikes = private.phone_strikes.strikes + 1, updated_at = now();
  elsif old.account_status = 'banned' and new.account_status = 'active' then
    delete from private.phone_strikes where phone_hash = v_hash and strikes = 1;
    update private.phone_strikes set strikes = strikes - 1, updated_at = now()
     where phone_hash = v_hash and strikes > 1;
  end if;
  return null;
end $$;
revoke all on function private.count_phone_strike() from public, anon, authenticated;

create trigger profiles_phone_strike after update of account_status on public.profiles
  for each row when (old.account_status is distinct from new.account_status)
  execute function private.count_phone_strike();

-- ---------------------------------------------------------------
-- Registrierung: Nummern-Sperre prüfen, «letzte Chance» merken
-- (sonst unverändert aus 20261206120000_grundlage.sql)
-- ---------------------------------------------------------------
create or replace function public.complete_registration(
  p_gender    public.gender,
  p_birthdate date,
  p_consents  public.consent_kind[],
  p_lang      text default 'de'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := auth.uid();
  v_phone   text;
  v_version text;
  v_strikes integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;

  select phone into v_phone from auth.users
   where id = v_uid and phone_confirmed_at is not null;
  if v_phone is null then
    raise exception 'phone_not_confirmed' using errcode = 'check_violation';
  end if;

  v_strikes := private.phone_strike_count(v_phone);
  if v_strikes >= 2 then
    raise exception 'phone_blocked' using errcode = 'insufficient_privilege';
  end if;

  if not public.is_adult(p_birthdate) then
    raise exception 'under_18' using errcode = 'check_violation';
  end if;

  if p_consents is null or not (p_consents @> array['terms', 'privacy', 'faith_data']::public.consent_kind[]) then
    raise exception 'consents_missing' using errcode = 'check_violation';
  end if;

  if exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'already_registered' using errcode = 'unique_violation';
  end if;

  select value #>> '{}' into v_version from public.app_config where key = 'legal_version';

  insert into public.profiles (id, gender, birthdate, lang, last_chance)
    values (v_uid, p_gender, p_birthdate, coalesce(p_lang, 'de'), v_strikes = 1);
  insert into public.private_details (user_id, phone) values (v_uid, v_phone);
  insert into public.consents (user_id, kind, version)
    select v_uid, k, v_version from unnest(array['terms', 'privacy', 'faith_data']::public.consent_kind[]) as k;
end $$;

-- Ist die eigene Nummer dauerhaft gesperrt? (für die Meldung in der App vor dem Registrieren)
create function public.my_phone_blocked() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.phone_strike_count((select phone from auth.users where id = auth.uid())) >= 2
$$;
revoke all on function public.my_phone_blocked() from public, anon;
grant execute on function public.my_phone_blocked() to authenticated;

-- Warnung «letzte Chance» gelesen
create function public.acknowledge_last_chance() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set last_chance_seen_at = now()
   where id = auth.uid() and last_chance and last_chance_seen_at is null;
$$;
revoke all on function public.acknowledge_last_chance() from public, anon;
grant execute on function public.acknowledge_last_chance() to authenticated;

-- ---------------------------------------------------------------
-- Wer die Löschung beantragt hat, kann nichts mehr tun (ausser «Konto behalten»)
-- (sonst unverändert aus 20261206220000_entdecken.sql)
-- ---------------------------------------------------------------
create or replace function private.require_active_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
        p public.profiles;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.profiles where id = v_uid;
  if not found then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;
  if p.account_status <> 'active' then
    raise exception 'account_banned' using errcode = 'insufficient_privilege';
  end if;
  if p.deletion_requested_at is not null then
    raise exception 'account_deleting' using errcode = 'insufficient_privilege';
  end if;
  if not public.profile_is_complete(p) then
    raise exception 'profile_incomplete' using errcode = 'check_violation';
  end if;
  return v_uid;
end $$;

-- Sichtbarkeit: Konten in Löschung sieht niemand, und sie sehen niemanden
-- (sonst unverändert aus 20261218100000_profil_pausieren.sql)
create or replace function private.visible_pair(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.profiles v
      join public.profiles c on c.id = p_c
      join auth.users u on u.id = c.id
     where v.id = p_v
       and c.id <> v.id
       and c.gender <> v.gender                                      -- Frauen sehen Männer, Männer Frauen
       and c.account_status = 'active'                               -- keine gesperrten Konten
       and c.deletion_requested_at is null                           -- keine Konten in Löschung
       and v.deletion_requested_at is null
       and not c.is_paused                                           -- keine pausierten Konten
       and c.review_paused_at is null                                -- nicht wegen Meldungen in Prüfung
       and v.review_paused_at is null                                -- wer in Prüfung ist, sieht niemanden
       and not v.is_paused                                           -- wer selbst pausiert, sieht niemanden (und zeigt kein Interesse)
       and u.phone_confirmed_at is not null                          -- Telefon bestätigt
       and public.is_adult(c.birthdate)                              -- ab 18
       and public.profile_is_complete(c)                             -- vollständig, mind. 1 Foto
       and exists (                                                  -- Hauptfoto hat die Bildprüfung bestanden
             select 1 from public.photos ph
              where ph.user_id = c.id and ph.position = 0 and ph.moderation_status = 'approved')
       and (not c.is_demo or v.is_tester)                            -- Testprofile nur für Testkonten
       and (not c.is_ghost or exists (                               -- Ghost: nur wer Interesse von ihr/ihm bekam
             select 1 from public.likes l
              where l.from_id = c.id and l.to_id = v.id and l.action = 'interest'))
       and not exists (                                              -- Blockierung in beide Richtungen
             select 1 from public.blocks b
              where (b.blocker_id = v.id and b.blocked_id = c.id)
                 or (b.blocker_id = c.id and b.blocked_id = v.id))
       and not coalesce((select m.excluded from public.value_match(v.id, c.id) m), false)  -- Dealbreaker
  );
$$;

-- ---------------------------------------------------------------
-- Löschung beantragen / zurücknehmen
-- ---------------------------------------------------------------
-- Dateien, die die Aufräum-Funktion noch aus der Ablage entfernen muss
create table private.storage_trash (
  bucket     text not null,
  path       text not null,
  created_at timestamptz not null default now(),
  primary key (bucket, path)
);
revoke all on private.storage_trash from public, anon, authenticated;

-- Auch gesperrte und unvollständige Konten dürfen sich löschen.
-- Rückgabe: Tag der endgültigen Löschung.
create function public.request_account_deletion() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_uid  uuid := auth.uid();
        v_when timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;

  update public.profiles set deletion_requested_at = coalesce(deletion_requested_at, now())
   where id = v_uid
   returning deletion_requested_at into v_when;

  -- Sprachnachrichten aller eigenen Gespräche zum Entfernen vormerken (beide Seiten)
  insert into private.storage_trash (bucket, path)
    select 'voice', msg.audio_path
      from public.messages msg
      join public.matches m on m.id = msg.match_id
     where v_uid in (m.user_a, m.user_b) and msg.audio_path is not null
  on conflict do nothing;

  -- Gespräche, Interesse und Vorschläge verschwinden sofort (auch bei den anderen)
  delete from public.matches where v_uid in (user_a, user_b);
  delete from public.likes where v_uid in (from_id, to_id);
  delete from public.daily_suggestions where v_uid in (user_id, suggested_id);
  delete from public.push_tokens where user_id = v_uid;
  -- frei gewordene Gesprächsplätze der anderen auffüllen
  perform private.focus_fill();

  return v_when + make_interval(days => private.cfg_int('deletion_grace_days', 30));
end $$;
revoke all on function public.request_account_deletion() from public, anon;
grant execute on function public.request_account_deletion() to authenticated;

-- «Konto behalten» (nur innerhalb der Frist)
create function public.cancel_account_deletion() returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_ok boolean;
begin
  update public.profiles set deletion_requested_at = null
   where id = auth.uid()
     and deletion_requested_at > now() - make_interval(days => private.cfg_int('deletion_grace_days', 30))
  returning true into v_ok;
  return coalesce(v_ok, false);
end $$;
revoke all on function public.cancel_account_deletion() from public, anon;
grant execute on function public.cancel_account_deletion() to authenticated;

-- ---------------------------------------------------------------
-- Endgültig löschen (nur die Serverfunktion account-purge mit Dienstschlüssel)
-- ---------------------------------------------------------------
create function public.purge_due_accounts(p_limit integer default 20) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.profiles
   where deletion_requested_at <= now() - make_interval(days => private.cfg_int('deletion_grace_days', 30))
   order by deletion_requested_at
   limit greatest(1, least(p_limit, 100))
$$;
revoke all on function public.purge_due_accounts(integer) from public, anon, authenticated;
grant execute on function public.purge_due_accounts(integer) to service_role;

create function public.purge_trash(p_limit integer default 200) returns table (bucket text, path text)
language sql stable security definer set search_path = '' as $$
  select t.bucket, t.path from private.storage_trash t order by t.created_at limit greatest(1, least(p_limit, 1000))
$$;
revoke all on function public.purge_trash(integer) from public, anon, authenticated;
grant execute on function public.purge_trash(integer) to service_role;

create function public.purge_trash_done(p_bucket text, p_paths text[]) returns void
language sql security definer set search_path = '' as $$
  delete from private.storage_trash where bucket = p_bucket and path = any(p_paths)
$$;
revoke all on function public.purge_trash_done(text, text[]) from public, anon, authenticated;
grant execute on function public.purge_trash_done(text, text[]) to service_role;

-- Passwort Zeitplan → Serverfunktion (im Vault, nie im Code)
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'account_purge_secret', 'Passwort Zeitplan → Serverfunktion account-purge');
select vault.create_secret('https://ftqwvcghdjifdwbmqxvb.supabase.co/functions/v1/account-purge', 'account_purge_url', 'Adresse der Serverfunktion account-purge');

create function public.account_purge_valid(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'account_purge_secret' and decrypted_secret = p_secret);
$$;
revoke all on function public.account_purge_valid(text) from public, anon, authenticated;
grant execute on function public.account_purge_valid(text) to service_role;

-- Stündlich: nur aufrufen, wenn es etwas zu tun gibt
create function private.account_purge_tick() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.purge_due_accounts(1))
     and not exists (select 1 from private.storage_trash) then
    return false;
  end if;
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'account_purge_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'account_purge_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  return true;
end $$;
revoke all on function private.account_purge_tick() from public, anon, authenticated;

select cron.schedule('account-purge', '47 * * * *', 'select private.account_purge_tick()');
