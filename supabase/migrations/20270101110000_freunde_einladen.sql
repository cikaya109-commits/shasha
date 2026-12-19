-- Freunde einladen
-- * Jede Person hat einen eigenen Einladungs-Code (XXXX-XXXX).
-- * Neue Person gibt den Code in den ersten 7 Tagen ein (nur zur Zuordnung – sie bekommt dafür NICHTS freigeschaltet;
--   App-Store-Regel: keine Belohnung fürs Herunterladen/Anmelden).
-- * Belohnt wird nur, wer einlädt: 7 Tage Gold (hinten angehängt), sobald die neue Person ein fertiges Profil
--   und ein freigegebenes Foto hat. Höchstens 5 Belohnungen in 365 Tagen.
-- * Nur echte neue Nummern: Fingerabdruck jeder Handynummer bleibt gespeichert (auch nach Konto löschen).
-- * Hinweis «Freunde einladen»: frühestens 7 Tage nach Anmeldung, an mind. 3 Tagen aktiv, ohne Gold,
--   höchstens 2-mal (zweites Mal frühestens 14 Tage später).

-- ---------------------------------------------------------------
-- Tabellen (nur Server)
-- ---------------------------------------------------------------
create table private.invite_codes (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  code       text not null unique check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  created_at timestamptz not null default now()
);

-- Jede Handynummer, die je ein Profil hatte (nur Fingerabdruck, nicht umkehrbar)
create table private.seen_phones (
  phone_hash text primary key,
  first_seen timestamptz not null default now()
);

create table private.referrals (
  id               uuid primary key default gen_random_uuid(),
  inviter_id       uuid references public.profiles (id) on delete set null,
  invitee_id       uuid unique references public.profiles (id) on delete set null,
  invitee_phone    text not null unique,  -- Fingerabdruck: dieselbe Nummer zählt nie zweimal
  status           text not null default 'pending' check (status in ('pending', 'rewarded', 'capped', 'expired')),
  created_at       timestamptz not null default now(),
  rewarded_at      timestamptz
);
create index referrals_inviter on private.referrals (inviter_id, status, rewarded_at);

create table private.app_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null,
  primary key (user_id, day)
);

create table private.invite_nudges (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  shown_count   smallint not null default 0,
  last_shown_at timestamptz,
  done          boolean not null default false
);

alter table private.invite_codes enable row level security;
alter table private.seen_phones enable row level security;
alter table private.referrals enable row level security;
alter table private.app_days enable row level security;
alter table private.invite_nudges enable row level security;
revoke all on private.invite_codes, private.seen_phones, private.referrals, private.app_days, private.invite_nudges
  from public, anon, authenticated;

-- Einstellungen (ohne neue App-Version änderbar)
insert into public.app_config (key, value) values
  ('invite_reward_days', '7'), ('invite_max_per_year', '5'), ('invite_enabled', 'true')
on conflict (key) do nothing;

-- ---------------------------------------------------------------
-- Handynummern merken (neue Profile + alle bestehenden)
-- ---------------------------------------------------------------
create function private.remember_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_phone text := (select phone from auth.users where id = new.id);
begin
  if coalesce(v_phone, '') <> '' then
    insert into private.seen_phones (phone_hash, first_seen)
    values (private.strike_hash(v_phone), coalesce((select created_at from auth.users where id = new.id), now()))
    on conflict (phone_hash) do nothing;
  end if;
  return null;
end $$;
revoke all on function private.remember_phone() from public, anon, authenticated;
create trigger profiles_remember_phone after insert on public.profiles
  for each row execute function private.remember_phone();

insert into private.seen_phones (phone_hash, first_seen)
select private.strike_hash(u.phone), u.created_at
  from auth.users u join public.profiles p on p.id = u.id
 where coalesce(u.phone, '') <> ''
on conflict (phone_hash) do nothing;

-- ---------------------------------------------------------------
-- Geschenk-/Belohnungs-Gold hinten anhängen (gleich wie beim Gold-Geschenk)
-- ---------------------------------------------------------------
create function private.add_gift_gold(p_user uuid, p_interval interval) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_until timestamptz;
begin
  select greatest(now(),
                  coalesce((select until from private.gift_gold where user_id = p_user), now()),
                  coalesce((select s.expires_at from public.subscriptions s where s.user_id = p_user and private.sub_is_gold(s)), now()))
         + p_interval
    into v_until;
  insert into private.gift_gold (user_id, until, updated_at) values (p_user, v_until, now())
  on conflict (user_id) do update set until = excluded.until, updated_at = now();
  perform private.refresh_gold(p_user);
  return v_until;
end $$;
revoke all on function private.add_gift_gold(uuid, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Belohnung prüfen (nach Code-Eingabe, Foto-Freigabe und stündlich)
-- ---------------------------------------------------------------
create function private.check_referral(p_invitee uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r private.referrals;
        p public.profiles;
        v_inviter public.profiles;
begin
  select * into r from private.referrals where invitee_id = p_invitee and status = 'pending' for update;
  if not found or r.inviter_id is null then return 'none'; end if;
  select * into p from public.profiles where id = p_invitee;
  if not found or p.account_status <> 'active' or not public.profile_is_complete(p)
     or not exists (select 1 from public.photos ph where ph.user_id = p_invitee and ph.moderation_status = 'approved') then
    return 'waiting';
  end if;
  select * into v_inviter from public.profiles where id = r.inviter_id;
  if not found or v_inviter.account_status <> 'active' then return 'waiting'; end if;
  if (select count(*) from private.referrals x
       where x.inviter_id = r.inviter_id and x.status = 'rewarded' and x.rewarded_at > now() - interval '365 days')
     >= private.cfg_int('invite_max_per_year', 5) then
    update private.referrals set status = 'capped' where id = r.id;
    return 'capped';
  end if;
  update private.referrals set status = 'rewarded', rewarded_at = now() where id = r.id;
  perform private.add_gift_gold(r.inviter_id, make_interval(days => private.cfg_int('invite_reward_days', 7)));
  return 'rewarded';
end $$;
revoke all on function private.check_referral(uuid) from public, anon, authenticated;

create function private.referral_after_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.moderation_status = 'approved' and old.moderation_status is distinct from 'approved' then
    perform private.check_referral(new.user_id);
  end if;
  return null;
end $$;
revoke all on function private.referral_after_photo() from public, anon, authenticated;
create trigger photos_referral after update of moderation_status on public.photos
  for each row execute function private.referral_after_photo();

-- Stündlich: offene Einladungen nachprüfen; nach 60 Tagen ohne fertiges Profil verfallen; alte Aktivtage löschen
create function private.referral_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0;
        r record;
begin
  update private.referrals set status = 'expired' where status = 'pending' and created_at < now() - interval '60 days';
  for r in select invitee_id from private.referrals where status = 'pending' and invitee_id is not null limit 500 loop
    if private.check_referral(r.invitee_id) = 'rewarded' then n := n + 1; end if;
  end loop;
  delete from private.app_days where day < (now() at time zone 'Europe/Zurich')::date - 60;
  return n;
end $$;
revoke all on function private.referral_tick() from public, anon, authenticated;
select cron.schedule('referral-tick', '41 * * * *', 'select private.referral_tick()');

-- ---------------------------------------------------------------
-- App: eigener Code und Stand
-- ---------------------------------------------------------------
create function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  out text := '';
begin
  for i in 0..7 loop
    out := out || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    if i = 3 then out := out || '-'; end if;
  end loop;
  return out;
end $$;
revoke all on function private.new_invite_code() from public, anon, authenticated;

create function public.get_my_invite()
returns table (code text, rewarded_this_year integer, max_per_year integer, reward_days integer,
               can_enter_code boolean, was_invited boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
        v_code text;
begin
  select ic.code into v_code from private.invite_codes ic where ic.user_id = v_uid;
  while v_code is null loop
    begin
      insert into private.invite_codes (user_id, code) values (v_uid, private.new_invite_code()) returning invite_codes.code into v_code;
    exception when unique_violation then
      select ic.code into v_code from private.invite_codes ic where ic.user_id = v_uid;
    end;
  end loop;
  return query select
    v_code,
    (select count(*)::integer from private.referrals x
      where x.inviter_id = v_uid and x.status = 'rewarded' and x.rewarded_at > now() - interval '365 days'),
    private.cfg_int('invite_max_per_year', 5),
    private.cfg_int('invite_reward_days', 7),
    (select u.created_at > now() - interval '7 days' from auth.users u where u.id = v_uid)
      and not exists (select 1 from private.referrals x where x.invitee_id = v_uid),
    exists (select 1 from private.referrals x where x.invitee_id = v_uid);
end $$;
revoke all on function public.get_my_invite() from public, anon;
grant execute on function public.get_my_invite() to authenticated;

-- ---------------------------------------------------------------
-- App: Code eingeben (nur neue Person, erste 7 Tage). Fehler als Antwort, damit der Versuchszähler bleibt.
-- ---------------------------------------------------------------
create function public.use_invite_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        v_raw text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
        v_code text;
        v_inviter uuid;
        v_phone text := (select phone from auth.users where id = v_uid);
        v_hash text;
        v_created timestamptz := (select created_at from auth.users where id = v_uid);
begin
  if not coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'invite_enabled'), true) then
    return jsonb_build_object('error', 'invite_off');
  end if;
  if not public.rate_limit_hit(v_uid, 'invite_code', 10, 3600) then
    raise exception 'too_many_attempts' using errcode = 'check_violation';
  end if;
  if char_length(v_raw) <> 8 then return jsonb_build_object('error', 'invite_invalid'); end if;
  v_code := substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4);
  select user_id into v_inviter from private.invite_codes where code = v_code;
  if v_inviter is null then return jsonb_build_object('error', 'invite_invalid'); end if;
  if v_inviter = v_uid then return jsonb_build_object('error', 'invite_own'); end if;
  if exists (select 1 from private.referrals where invitee_id = v_uid) then
    return jsonb_build_object('error', 'invite_already');
  end if;
  if v_created is null or v_created < now() - interval '7 days' then
    return jsonb_build_object('error', 'invite_too_late');
  end if;
  if coalesce(v_phone, '') = '' then return jsonb_build_object('error', 'invite_not_new'); end if;
  v_hash := private.strike_hash(v_phone);
  -- Nummer schon früher hier (anderes, gelöschtes Konto) oder schon einmal eingeladen → zählt nicht
  if exists (select 1 from private.seen_phones s where s.phone_hash = v_hash and s.first_seen < v_created - interval '1 minute')
     or exists (select 1 from private.referrals x where x.invitee_phone = v_hash) then
    return jsonb_build_object('error', 'invite_not_new');
  end if;
  -- Gegenseitig einladen zählt nicht
  if exists (select 1 from private.referrals x where x.inviter_id = v_uid and x.invitee_id = v_inviter) then
    return jsonb_build_object('error', 'invite_own');
  end if;
  insert into private.referrals (inviter_id, invitee_id, invitee_phone) values (v_inviter, v_uid, v_hash);
  perform private.check_referral(v_uid);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.use_invite_code(text) from public, anon;
grant execute on function public.use_invite_code(text) to authenticated;

-- ---------------------------------------------------------------
-- App: Aktivtag merken (einmal pro Tag beim Öffnen)
-- ---------------------------------------------------------------
create function public.note_app_open() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then return; end if;
  insert into private.app_days (user_id, day) values (v_uid, (now() at time zone 'Europe/Zurich')::date)
  on conflict do nothing;
end $$;
revoke all on function public.note_app_open() from public, anon;
grant execute on function public.note_app_open() to authenticated;

-- ---------------------------------------------------------------
-- App: Hinweis «Freunde einladen» zeigen? (zählt das Zeigen gleich mit)
-- ---------------------------------------------------------------
create function public.take_invite_nudge() returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        n private.invite_nudges;
begin
  if not coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'invite_enabled'), true) then return false; end if;
  if (select created_at from auth.users where id = v_uid) > now() - interval '7 days' then return false; end if;
  if (select count(*) from private.app_days where user_id = v_uid) < 3 then return false; end if;
  if (select is_gold from public.profiles where id = v_uid) then return false; end if;
  if exists (select 1 from public.subscriptions s where s.user_id = v_uid) then return false; end if;
  if exists (select 1 from private.referrals x where x.inviter_id = v_uid and x.status = 'rewarded') then return false; end if;
  select * into n from private.invite_nudges where user_id = v_uid for update;
  if found and (n.done or n.shown_count >= 2 or n.last_shown_at > now() - interval '14 days') then return false; end if;
  insert into private.invite_nudges (user_id, shown_count, last_shown_at) values (v_uid, 1, now())
  on conflict (user_id) do update set shown_count = private.invite_nudges.shown_count + 1, last_shown_at = now();
  return true;
end $$;
revoke all on function public.take_invite_nudge() from public, anon;
grant execute on function public.take_invite_nudge() to authenticated;

-- «Freunde einladen» angetippt → nie wieder zeigen
create function public.invite_nudge_done() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  insert into private.invite_nudges (user_id, shown_count, last_shown_at, done) values (v_uid, 1, now(), true)
  on conflict (user_id) do update set done = true;
end $$;
revoke all on function public.invite_nudge_done() from public, anon;
grant execute on function public.invite_nudge_done() to authenticated;
