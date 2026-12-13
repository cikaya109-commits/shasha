-- Anrufe (Audio und Video) über Stream.
-- Ton und Bild gehen live über Stream (EU) und werden NICHT aufgezeichnet.
-- Hier steht nur, DASS angerufen wurde (wer, wann, wie lange, Audio/Video):
-- für das Tageslimit, den Hinweis im Chat und für Meldungen.
--
-- Regeln:
--   - nur im eigenen aktiven Match (wie Nachrichten schreiben)
--   - nur wenn beide Anrufe erlauben (Schalter im Profil, Standard: an)
--   - Tageslimit Audio + Video zusammen: 30 Min. gratis, 60 Min. Gold (app_config)
--   - ein Anruf dauert höchstens so lange, wie BEIDE noch Minuten haben
--   - Notschalter: calls_enabled / video_enabled in app_config

insert into public.app_config (key, value) values
  ('calls_enabled', 'true'),
  ('video_enabled', 'true'),
  ('call_minutes_free', '30'),
  ('call_minutes_gold', '60'),
  ('calls_per_hour', '20')
on conflict (key) do nothing;

alter table public.profiles add column calls_allowed boolean not null default true;
grant update (calls_allowed) on public.profiles to authenticated;

create table public.calls (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.matches (id) on delete cascade,
  caller_id    uuid not null references public.profiles (id) on delete cascade,
  callee_id    uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('audio', 'video')),
  status       text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'missed', 'declined')),
  max_seconds  integer not null check (max_seconds between 0 and 86400),
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  ended_at     timestamptz,
  check (caller_id <> callee_id)
);
create index calls_caller_idx on public.calls (caller_id, created_at desc);
create index calls_callee_idx on public.calls (callee_id, created_at desc);
create index calls_match_idx  on public.calls (match_id, created_at desc);

alter table public.calls enable row level security;
create policy "eigene Anrufe lesen" on public.calls
  for select to authenticated
  using ((select auth.uid()) in (caller_id, callee_id));
revoke all on public.calls from anon, authenticated;
grant select on public.calls to authenticated;

-- Beginn des heutigen Tages in der Zeitzone der Person
create function private.day_start(p_uid uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select (private.local_day(p_uid)::timestamp) at time zone
         coalesce((select timezone from public.profiles where id = p_uid), 'Europe/Zurich');
$$;
revoke all on function private.day_start(uuid) from public, anon, authenticated;

-- Tageslimit in Sekunden (Gold oder gratis)
create function private.call_limit_seconds(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select 60 * case when coalesce((select is_gold from public.profiles where id = p_uid), false)
                   then private.cfg_int('call_minutes_gold', 60)
                   else private.cfg_int('call_minutes_free', 30) end;
$$;
revoke all on function private.call_limit_seconds(uuid) from public, anon, authenticated;

-- Heute schon verbrauchte Sekunden (laufende Anrufe zählen bis jetzt, höchstens bis zu ihrem Maximum)
create function private.call_used_seconds(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(greatest(0, extract(epoch from
           least(coalesce(c.ended_at, now()), c.started_at + make_interval(secs => c.max_seconds)) - c.started_at)))::integer, 0)
    from public.calls c
   where p_uid in (c.caller_id, c.callee_id)
     and c.started_at is not null
     and c.started_at >= private.day_start(p_uid) - interval '1 day'
     and coalesce(c.ended_at, now()) > private.day_start(p_uid);
$$;
revoke all on function private.call_used_seconds(uuid) from public, anon, authenticated;

create function private.call_remaining_seconds(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, private.call_limit_seconds(p_uid) - private.call_used_seconds(p_uid));
$$;
revoke all on function private.call_remaining_seconds(uuid) from public, anon, authenticated;

-- Liegengebliebene Anrufe aufräumen (App abgestürzt, niemand hat abgenommen)
create function private.calls_tidy(p_a uuid, p_b uuid) returns void
language sql security definer set search_path = '' as $$
  update public.calls set status = 'missed', ended_at = now()
   where status = 'ringing' and created_at < now() - interval '45 seconds'
     and (caller_id in (p_a, p_b) or callee_id in (p_a, p_b));
  update public.calls set status = 'ended', ended_at = started_at + make_interval(secs => max_seconds)
   where status = 'active' and started_at + make_interval(secs => max_seconds + 30) < now()
     and (caller_id in (p_a, p_b) or callee_id in (p_a, p_b));
$$;
revoke all on function private.calls_tidy(uuid, uuid) from public, anon, authenticated;

create function private.cfg_bool(p_key text, p_default boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::boolean from public.app_config where key = p_key), p_default)
$$;
revoke all on function private.cfg_bool(text, boolean) from public, anon, authenticated;

-- Meine Minuten heute + ob Anrufe/Video gerade möglich sind
create function public.get_call_minutes()
returns table (remaining_seconds integer, limit_seconds integer, calls_enabled boolean, video_enabled boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  return query select private.call_remaining_seconds(v_uid), private.call_limit_seconds(v_uid),
                      private.cfg_bool('calls_enabled', true), private.cfg_bool('video_enabled', true);
end $$;
revoke all on function public.get_call_minutes() from public, anon;
grant execute on function public.get_call_minutes() to authenticated;

-- Anruf beginnen (klingelt beim Gegenüber)
create function public.start_call(p_match uuid, p_kind text)
returns table (call_id uuid, max_seconds integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid     uuid := private.require_active_user();
  v_partner uuid;
  v_max     integer;
  v_id      uuid;
begin
  if not private.cfg_bool('calls_enabled', true) then
    raise exception 'calls_disabled' using errcode = 'check_violation';
  end if;
  if p_kind not in ('audio', 'video') then
    raise exception 'invalid_kind' using errcode = 'check_violation';
  end if;
  if p_kind = 'video' and not private.cfg_bool('video_enabled', true) then
    raise exception 'video_disabled' using errcode = 'check_violation';
  end if;

  v_partner := private.chat_partner(p_match, v_uid);
  if v_partner is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  perform pg_advisory_xact_lock(hashtext('call:' || least(v_uid, v_partner)::text || greatest(v_uid, v_partner)::text));

  if not coalesce((select calls_allowed from public.profiles where id = v_uid), true) then
    raise exception 'calls_off_me' using errcode = 'check_violation';
  end if;
  if not coalesce((select calls_allowed from public.profiles where id = v_partner), true) then
    raise exception 'calls_off_other' using errcode = 'check_violation';
  end if;

  perform private.calls_tidy(v_uid, v_partner);
  if exists (select 1 from public.calls c
              where c.status in ('ringing', 'active')
                and (c.caller_id in (v_uid, v_partner) or c.callee_id in (v_uid, v_partner))) then
    raise exception 'busy' using errcode = 'check_violation';
  end if;

  if (select count(*) from public.calls c where c.caller_id = v_uid and c.created_at > now() - interval '1 hour')
     >= private.cfg_int('calls_per_hour', 20) then
    raise exception 'too_many_calls' using errcode = 'check_violation';
  end if;

  if private.call_remaining_seconds(v_uid) < 60 then
    raise exception 'no_minutes_me' using errcode = 'check_violation';
  end if;
  if private.call_remaining_seconds(v_partner) < 60 then
    raise exception 'no_minutes_other' using errcode = 'check_violation';
  end if;
  v_max := least(private.call_remaining_seconds(v_uid), private.call_remaining_seconds(v_partner));

  insert into public.calls (match_id, caller_id, callee_id, kind, max_seconds)
  values (p_match, v_uid, v_partner, p_kind, v_max)
  returning id into v_id;
  return query select v_id, v_max;
end $$;
revoke all on function public.start_call(uuid, text) from public, anon;
grant execute on function public.start_call(uuid, text) to authenticated;

-- Abnehmen (nur die angerufene Person, nur solange es klingelt)
create function public.answer_call(p_call uuid)
returns table (call_id uuid, max_seconds integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := private.require_active_user();
  c     public.calls;
  v_max integer;
begin
  select * into c from public.calls where id = p_call for update;
  if c.id is null or c.callee_id <> v_uid or c.status <> 'ringing'
     or c.created_at < now() - interval '45 seconds'
     or private.chat_partner(c.match_id, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  v_max := least(c.max_seconds, private.call_remaining_seconds(c.caller_id), private.call_remaining_seconds(c.callee_id));
  if v_max < 30 then
    raise exception 'no_minutes_me' using errcode = 'check_violation';
  end if;
  update public.calls set status = 'active', started_at = now(), max_seconds = v_max where id = p_call;
  return query select p_call, v_max;
end $$;
revoke all on function public.answer_call(uuid) from public, anon;
grant execute on function public.answer_call(uuid) to authenticated;

-- Auflegen / ablehnen / abbrechen (beide Seiten)
create function public.end_call(p_call uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
  c     public.calls;
begin
  select * into c from public.calls where id = p_call for update;
  if c.id is null or v_uid not in (c.caller_id, c.callee_id) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if c.status = 'ringing' then
    update public.calls set status = case when v_uid = c.callee_id then 'declined' else 'missed' end, ended_at = now()
     where id = p_call;
  elsif c.status = 'active' then
    update public.calls set status = 'ended',
           ended_at = least(now(), c.started_at + make_interval(secs => c.max_seconds))
     where id = p_call;
  end if;
end $$;
revoke all on function public.end_call(uuid) from public, anon;
grant execute on function public.end_call(uuid) to authenticated;

-- Für die Serverfunktion «call-token» (nur Dienst-Rolle): darf diese Person in diesen Anruf?
create function public.call_access(p_call uuid, p_user uuid)
returns table (call_id uuid, kind text, caller_id uuid, callee_id uuid, status text, max_seconds integer,
               caller_name text, callee_name text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.kind, c.caller_id, c.callee_id, c.status, c.max_seconds, a.first_name, b.first_name
    from public.calls c
    join public.profiles a on a.id = c.caller_id
    join public.profiles b on b.id = c.callee_id
   where c.id = p_call
     and p_user in (c.caller_id, c.callee_id)
     and c.status in ('ringing', 'active')
     and private.chat_partner(c.match_id, p_user) is not null;
$$;
revoke all on function public.call_access(uuid, uuid) from public, anon, authenticated;
grant execute on function public.call_access(uuid, uuid) to service_role;

-- Darf sich diese Person überhaupt bei Stream anmelden (um Anrufe zu empfangen)?
create function public.call_connect_ok(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.cfg_bool('calls_enabled', true)
     and exists (select 1 from public.profiles p where p.id = p_user and p.account_status = 'active')
     and exists (select 1 from public.matches m
                  where p_user in (m.user_a, m.user_b) and m.status = 'active' and m.unmatched_at is null);
$$;
revoke all on function public.call_connect_ok(uuid) from public, anon, authenticated;
grant execute on function public.call_connect_ok(uuid) to service_role;

-- Echtzeit: neue/aktualisierte Anrufe (die Leseregel oben gilt auch hier)
alter publication supabase_realtime add table public.calls;
