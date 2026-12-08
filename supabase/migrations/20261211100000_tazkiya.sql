-- Etappe 5b.1: Tazkiya (Empfehlungen)
-- * Jede Person lädt bis zu 3 Bürgende per persönlichem Link ein (14 Tage gültig).
-- * Bürgende bestätigen ihre Telefonnummer (Serverfunktion «tazkiya»), wählen die Beziehung,
--   die Jahre und schreiben 1–3 Sätze (max. 400 Zeichen). Familie (Eltern, Geschwister,
--   Ehepartner) ist nicht erlaubt; die Bürgenden bestätigen das ausdrücklich.
-- * Die eigene Nummer geht nicht; eine Nummer bürgt für höchstens 5 Personen.
-- * Telefonnummern werden nie gespeichert, nur ein geheimer Fingerabdruck (HMAC mit
--   Schlüssel im Vault), damit «höchstens 5» prüfbar ist.
-- * Der Link selbst wird nur als Fingerabdruck gespeichert; «Erinnern» erzeugt einen neuen Link.
-- * Andere sehen Vorname mit Initiale, Beziehung und Jahre; den Text erst nach einem Match.
-- * Wird ein Konto gesperrt, werden die von seiner Nummer abgegebenen Empfehlungen zur Prüfung markiert.

create type public.endorsement_relation as enum ('imam_teacher', 'employer', 'family_friend', 'study', 'neighborhood');

insert into public.app_config (key, value) values
  ('tazkiya_max_invites', '3'),
  ('tazkiya_max_per_phone', '5');

-- Geheimer Schlüssel für Telefon-Fingerabdrücke
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'phone_hash_key', 'Schlüssel für Telefon-Fingerabdrücke (Tazkiya)');

-- Telefonnummer vereinheitlichen (nur Ziffern, ohne führendes 00) und daraus den Fingerabdruck bilden
create function private.phone_hash(p_phone text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if v_digits like '00%' then v_digits := substr(v_digits, 3); end if;
  if v_digits !~ '^[1-9][0-9]{6,14}$' then return null; end if;
  return encode(extensions.hmac(v_digits,
                (select decrypted_secret from vault.decrypted_secrets where name = 'phone_hash_key'), 'sha256'), 'hex');
end $$;
revoke all on function private.phone_hash(text) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------
create table public.endorsement_invites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  name       text not null check (char_length(name) between 1 and 40),   -- wie die Person den Bürgenden nennt (nur für sich)
  status     text not null default 'sent' check (status in ('sent', 'used', 'revoked')),
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now(),
  sent_at    timestamptz not null default now()                         -- letzter Link (beim Erinnern neu)
);
create index endorsement_invites_user_idx on public.endorsement_invites (user_id, status);

create table public.endorsements (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  invite_id           uuid references public.endorsement_invites (id) on delete set null,
  endorser_phone_hash text not null,
  endorser_name       text not null check (char_length(endorser_name) between 2 and 40),  -- «Vorname I.»
  relation            public.endorsement_relation not null,
  years_known         smallint not null check (years_known between 1 and 60),
  text                text not null check (char_length(text) between 20 and 400),
  is_visible          boolean not null default true,     -- die Person kann ausblenden, nie ändern
  flagged             boolean not null default false,    -- zur Prüfung (z. B. Bürge gesperrt) → für andere unsichtbar
  created_at          timestamptz not null default now(),
  unique (user_id, endorser_phone_hash)
);
create index endorsements_phone_idx on public.endorsements (endorser_phone_hash);
create index endorsements_user_idx on public.endorsements (user_id);

alter table public.endorsement_invites enable row level security;
alter table public.endorsements enable row level security;
revoke all on public.endorsement_invites, public.endorsements from anon, authenticated;

-- Eigene Einladungen lesen (ohne Link-Fingerabdruck); Änderungen nur über Funktionen
grant select (id, user_id, name, status, expires_at, created_at, sent_at) on public.endorsement_invites to authenticated;
create policy "eigene Einladungen lesen" on public.endorsement_invites
  for select to authenticated using (user_id = (select auth.uid()));

-- Eigene Empfehlungen lesen (ohne Telefon-Fingerabdruck); für andere nur über get_endorsements()
grant select (id, user_id, endorser_name, relation, years_known, text, is_visible, flagged, created_at)
  on public.endorsements to authenticated;
create policy "eigene Empfehlungen lesen" on public.endorsements
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- App: einladen, erinnern, zurückziehen, ein-/ausblenden
-- ---------------------------------------------------------------
-- Neuer Link: 32 zufällige Bytes, URL-tauglich. Gespeichert wird nur der Fingerabdruck.
create function private.new_invite_token() returns text
language sql volatile set search_path = '' as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(32), 'base64'), '='), '+/', '-_')
$$;

create function private.token_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
$$;

-- Plätze belegt: offene, nicht abgelaufene Einladungen + erhaltene Empfehlungen
create function private.tazkiya_slots_used(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.endorsement_invites
           where user_id = p_uid and status = 'sent' and expires_at > now())::integer
       + (select count(*) from public.endorsements where user_id = p_uid)::integer
$$;

create function public.create_endorsement_invite(p_name text)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_name  text := btrim(private.clean_text(coalesce(p_name, '')));
  v_max   integer := coalesce((select (value #>> '{}')::integer from public.app_config where key = 'tazkiya_max_invites'), 3);
  v_token text := private.new_invite_token();
begin
  perform pg_advisory_xact_lock(hashtext('tazkiya:' || v_uid::text));
  if char_length(v_name) not between 1 and 40 then
    raise exception 'invalid_name' using errcode = 'check_violation';
  end if;
  if private.contact_kind(v_name) is not null or private.text_flag(v_name, false) is not null then
    raise exception 'text_not_allowed' using errcode = 'check_violation';
  end if;
  if private.tazkiya_slots_used(v_uid) >= v_max then
    raise exception 'too_many_invites' using errcode = 'check_violation';
  end if;
  -- Bremse: höchstens 10 neue Links pro Tag
  if (select count(*) from public.endorsement_invites i
       where i.user_id = v_uid and i.sent_at > now() - interval '24 hours') >= 10 then
    raise exception 'rate_limited' using errcode = 'check_violation';
  end if;
  return query
    insert into public.endorsement_invites (user_id, token_hash, name)
    values (v_uid, private.token_hash(v_token), v_name)
    returning endorsement_invites.id, v_token, endorsement_invites.expires_at;
end $$;

-- Erinnern: neuer Link (der alte gilt nicht mehr), wieder 14 Tage gültig
create function public.renew_endorsement_invite(p_id uuid)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_token text := private.new_invite_token();
  v_max   integer := coalesce((select (value #>> '{}')::integer from public.app_config where key = 'tazkiya_max_invites'), 3);
  v_inv   public.endorsement_invites;
begin
  perform pg_advisory_xact_lock(hashtext('tazkiya:' || v_uid::text));
  select * into v_inv from public.endorsement_invites i where i.id = p_id and i.user_id = v_uid and i.status = 'sent';
  if v_inv.id is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if v_inv.expires_at <= now() and private.tazkiya_slots_used(v_uid) >= v_max then
    raise exception 'too_many_invites' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.endorsement_invites i
       where i.user_id = v_uid and i.sent_at > now() - interval '24 hours') >= 10 then
    raise exception 'rate_limited' using errcode = 'check_violation';
  end if;
  return query
    update public.endorsement_invites i
       set token_hash = private.token_hash(v_token), expires_at = now() + interval '14 days', sent_at = now()
     where i.id = p_id
    returning i.id, v_token, i.expires_at;
end $$;

create function public.revoke_endorsement_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  update public.endorsement_invites set status = 'revoked'
   where id = p_id and user_id = v_uid and status = 'sent';
end $$;

create function public.set_endorsement_visible(p_id uuid, p_visible boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  update public.endorsements set is_visible = coalesce(p_visible, true)
   where id = p_id and user_id = v_uid;
end $$;

-- ---------------------------------------------------------------
-- Andere: Empfehlungen einer Person ansehen
-- ---------------------------------------------------------------
-- Sichtbar für: die Person selbst, Matches, und wem die Person heute vorgeschlagen wurde.
-- Text nur für die Person selbst und Matches.
create function public.get_endorsements(p_user uuid)
returns table (id uuid, endorser_name text, relation public.endorsement_relation, years_known smallint,
               text text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := private.require_active_user();
  v_rel text;
begin
  if p_user = v_uid then
    v_rel := 'self';
  elsif exists (select 1 from public.matches m
                 where m.user_a = least(v_uid, p_user) and m.user_b = greatest(v_uid, p_user)
                   and m.status <> 'ended' and m.unmatched_at is null)
        and exists (select 1 from public.profiles o where o.id = p_user and o.account_status = 'active')
        and not exists (select 1 from public.blocks b
                         where (b.blocker_id = v_uid and b.blocked_id = p_user)
                            or (b.blocker_id = p_user and b.blocked_id = v_uid)) then
    v_rel := 'match';
  elsif exists (select 1 from public.daily_suggestions ds
                 where ds.user_id = v_uid and ds.suggested_id = p_user and ds.day = private.local_day(v_uid))
        and private.visible_pair(v_uid, p_user) then
    v_rel := 'suggestion';
  else
    return;
  end if;
  return query
    select e.id, e.endorser_name, e.relation, e.years_known,
           case when v_rel in ('self', 'match') then e.text end,
           e.created_at
      from public.endorsements e
     where e.user_id = p_user
       and (v_rel = 'self' or (e.is_visible and not e.flagged))
     order by e.created_at;
end $$;

-- Anzahl sichtbarer Empfehlungen (für Abzeichen; nur intern)
create function private.endorsement_count(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.endorsements where user_id = p_user and is_visible and not flagged
$$;
revoke all on function private.endorsement_count(uuid) from public, anon;

-- ---------------------------------------------------------------
-- Serverfunktion «tazkiya» (nur Server-Rolle): Link prüfen und Empfehlung speichern
-- ---------------------------------------------------------------
-- Was die Webseite über den Link zeigen darf: nur Vorname der Person und Gültigkeit
create function public.endorsement_invite_info(p_token text)
returns table (invite_id uuid, owner_id uuid, first_name text, lang text, state text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.user_id, p.first_name, p.lang,
         case when i.status = 'used' then 'used'
              when i.status = 'revoked' or p.account_status <> 'active' then 'invalid'
              when i.expires_at <= now() then 'expired'
              else 'open' end
    from public.endorsement_invites i
    join public.profiles p on p.id = i.user_id
   where i.token_hash = private.token_hash(p_token)
$$;

create function public.redeem_endorsement(p_token text, p_phone text, p_first_name text, p_last_name text,
                                          p_relation public.endorsement_relation, p_years integer,
                                          p_text text, p_not_family boolean)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_inv   public.endorsement_invites;
  v_hash  text := private.phone_hash(p_phone);
  v_first text := btrim(private.clean_text(coalesce(p_first_name, '')));
  v_last  text := btrim(private.clean_text(coalesce(p_last_name, '')));
  v_text  text := btrim(private.clean_text(coalesce(p_text, '')));
  v_name  text;
  v_max   integer := coalesce((select (value #>> '{}')::integer from public.app_config where key = 'tazkiya_max_per_phone'), 5);
  v_id    uuid;
begin
  select * into v_inv from public.endorsement_invites where token_hash = private.token_hash(p_token) for update;
  if v_inv.id is null or v_inv.status <> 'sent'
     or not exists (select 1 from public.profiles where id = v_inv.user_id and account_status = 'active') then
    raise exception 'invalid_invite' using errcode = 'check_violation';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'invite_expired' using errcode = 'check_violation';
  end if;
  if coalesce(p_not_family, false) is not true then
    raise exception 'family_not_allowed' using errcode = 'check_violation';
  end if;
  if v_hash is null then
    raise exception 'invalid_phone' using errcode = 'check_violation';
  end if;
  if v_hash = private.phone_hash((select phone from auth.users where id = v_inv.user_id)) then
    raise exception 'own_phone' using errcode = 'check_violation';
  end if;
  if p_relation is null then
    raise exception 'invalid_relation' using errcode = 'check_violation';
  end if;
  if p_years is null or p_years not between 1 and 60 then
    raise exception 'invalid_years' using errcode = 'check_violation';
  end if;
  if char_length(v_first) not between 1 and 30 or char_length(v_last) not between 1 and 40
     or v_first ~ '[0-9@/]' or v_last ~ '[0-9@/]' then
    raise exception 'invalid_name' using errcode = 'check_violation';
  end if;
  if char_length(v_text) not between 20 and 400 then
    raise exception 'invalid_text' using errcode = 'check_violation';
  end if;
  if private.contact_kind(v_text) is not null then
    raise exception 'contact_not_allowed' using errcode = 'check_violation';
  end if;
  if private.text_flag(v_text, false) is not null or private.text_flag(v_first || ' ' || v_last, false) is not null then
    raise exception 'text_not_allowed' using errcode = 'check_violation';
  end if;
  perform pg_advisory_xact_lock(hashtext('tazkiya-phone:' || v_hash));
  if exists (select 1 from public.endorsements where user_id = v_inv.user_id and endorser_phone_hash = v_hash) then
    raise exception 'already_endorsed' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.endorsements where endorser_phone_hash = v_hash) >= v_max then
    raise exception 'phone_limit' using errcode = 'check_violation';
  end if;

  v_name := v_first || ' ' || upper(left(v_last, 1)) || '.';
  insert into public.endorsements (user_id, invite_id, endorser_phone_hash, endorser_name, relation, years_known, text)
  values (v_inv.user_id, v_inv.id, v_hash, v_name, p_relation, p_years, v_text)
  returning id into v_id;
  update public.endorsement_invites set status = 'used' where id = v_inv.id;
  return v_id;
end $$;

revoke all on function public.endorsement_invite_info(text) from public, anon, authenticated;
revoke all on function public.redeem_endorsement(text, text, text, text, public.endorsement_relation, integer, text, boolean) from public, anon, authenticated;
grant execute on function public.endorsement_invite_info(text) to service_role;
grant execute on function public.redeem_endorsement(text, text, text, text, public.endorsement_relation, integer, text, boolean) to service_role;

revoke all on function public.create_endorsement_invite(text) from public, anon;
revoke all on function public.renew_endorsement_invite(uuid) from public, anon;
revoke all on function public.revoke_endorsement_invite(uuid) from public, anon;
revoke all on function public.set_endorsement_visible(uuid, boolean) from public, anon;
revoke all on function public.get_endorsements(uuid) from public, anon;
grant execute on function public.create_endorsement_invite(text) to authenticated;
grant execute on function public.renew_endorsement_invite(uuid) to authenticated;
grant execute on function public.revoke_endorsement_invite(uuid) to authenticated;
grant execute on function public.set_endorsement_visible(uuid, boolean) to authenticated;
grant execute on function public.get_endorsements(uuid) to authenticated;
revoke all on function private.tazkiya_slots_used(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Gesperrtes Konto: von seiner Nummer abgegebene Empfehlungen zur Prüfung markieren
-- ---------------------------------------------------------------
create function private.flag_endorsements_of_banned() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_hash text := private.phone_hash((select phone from auth.users where id = new.id));
begin
  if v_hash is not null then
    update public.endorsements set flagged = true where endorser_phone_hash = v_hash;
  end if;
  return new;
end $$;
revoke all on function private.flag_endorsements_of_banned() from public, anon, authenticated;

create trigger profiles_banned_flag_endorsements
  after update of account_status on public.profiles
  for each row when (new.account_status = 'banned' and old.account_status is distinct from 'banned')
  execute function private.flag_endorsements_of_banned();
