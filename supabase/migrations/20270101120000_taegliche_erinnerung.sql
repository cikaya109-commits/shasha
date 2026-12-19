-- Tägliche Erinnerung «Deine Vorschläge für heute sind da»
-- * Einmal am Tag um 19 Uhr Ortszeit (profiles.timezone), ohne Namen/Fotos.
-- * Nur wenn: Benachrichtigungen + Erinnerung an, Gerät angemeldet, Konto aktiv, Profil fertig, nicht pausiert,
--   heute noch nicht in der App, in den letzten 14 Tagen in der App, und es heute offene Vorschläge gibt.
-- * Schalter ohne neue App-Version: daily_reminder_enabled / daily_reminder_hour / daily_reminder_quiet_days.

alter table public.profiles add column daily_reminder boolean not null default true;
grant update (daily_reminder) on public.profiles to authenticated;

-- Wann war die Person zuletzt in der App (genauer Zeitpunkt, für «heute schon da?» in ihrer Zeitzone)
create table private.app_last_open (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  at      timestamptz not null default now()
);
alter table private.app_last_open enable row level security;
revoke all on private.app_last_open from public, anon, authenticated;

insert into public.app_config (key, value) values
  ('daily_reminder_enabled', 'true'), ('daily_reminder_hour', '19'), ('daily_reminder_quiet_days', '14')
on conflict (key) do nothing;

create or replace function public.note_app_open() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then return; end if;
  insert into private.app_days (user_id, day) values (v_uid, (now() at time zone 'Europe/Zurich')::date)
  on conflict do nothing;
  insert into private.app_last_open (user_id, at) values (v_uid, now())
  on conflict (user_id) do update set at = now();
end $$;

-- Benachrichtigung ohne Gespräch
alter table private.push_outbox alter column match_id drop not null;
alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily'));
alter table private.push_outbox add constraint push_outbox_match_needed check (kind = 'daily' or match_id is not null);

-- Erinnerung für eine Person prüfen und ggf. senden (gibt true zurück, wenn gesendet)
create function private.daily_reminder_for(p_uid uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
        v_last timestamptz;
        v_open integer;
begin
  select * into p from public.profiles where id = p_uid;
  if not found or p.account_status <> 'active' or p.is_paused or p.deletion_requested_at is not null
     or not p.push_enabled or not p.daily_reminder or not public.profile_is_complete(p) then
    return false;
  end if;
  if not exists (select 1 from public.push_tokens where user_id = p_uid) then return false; end if;
  select at into v_last from private.app_last_open where user_id = p_uid;
  -- nie gesehen, länger als 14 Tage weg, oder heute schon da → nichts
  if v_last is null or v_last < now() - make_interval(days => private.cfg_int('daily_reminder_quiet_days', 14))
     or (v_last at time zone p.timezone)::date = private.local_day(p_uid) then
    return false;
  end if;
  -- höchstens eine pro Tag
  if exists (select 1 from private.push_outbox o
              where o.recipient_id = p_uid and o.kind = 'daily' and o.created_at > now() - interval '20 hours') then
    return false;
  end if;
  -- Vorschläge für heute bereitstellen (dieselben, die beim Öffnen kämen) und offene zählen
  perform private.fill_suggestions(p_uid, 'filter');
  select count(*) into v_open from public.daily_suggestions ds
   where ds.user_id = p_uid and ds.day = private.local_day(p_uid) and ds.stack = 'filter'
     and private.open_suggestion(p_uid, ds.suggested_id)
     and not private.suggestion_locked(p_uid, ds.suggested_id);
  if v_open = 0 then return false; end if;

  insert into private.push_outbox (recipient_id, match_id, kind) values (p_uid, null, 'daily');
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_secret')),
    body    := jsonb_build_object('recipient', p_uid, 'match', null, 'kind', 'daily'),
    timeout_milliseconds := 5000
  );
  return true;
end $$;
revoke all on function private.daily_reminder_for(uuid) from public, anon, authenticated;

-- Stündlich: alle, bei denen es gerade 19 Uhr ist
create function private.daily_reminder_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0;
        r record;
begin
  if not coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'daily_reminder_enabled'), true) then
    return 0;
  end if;
  for r in
    select p.id from public.profiles p
      join private.app_last_open l on l.user_id = p.id
     where p.account_status = 'active' and not p.is_paused and p.push_enabled and p.daily_reminder
       and extract(hour from now() at time zone p.timezone) = private.cfg_int('daily_reminder_hour', 19)
       and l.at > now() - make_interval(days => private.cfg_int('daily_reminder_quiet_days', 14))
     limit 5000
  loop
    begin
      if private.daily_reminder_for(r.id) then n := n + 1; end if;
    exception when others then
      raise warning 'daily_reminder % failed: %', r.id, sqlerrm;  -- eine Person darf die anderen nicht aufhalten
    end;
  end loop;
  return n;
end $$;
revoke all on function private.daily_reminder_tick() from public, anon, authenticated;
select cron.schedule('daily-reminder', '3 * * * *', 'select private.daily_reminder_tick()');
