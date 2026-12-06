-- Etappe 3: Entdecken und Match
-- Tabellen: likes, matches, blocks, daily_suggestions
-- Funktionen: get_daily_suggestions, set_discovery_filters, express_interest,
--             skip_profile, get_matches, block_user
-- Grundsatz: Profile anderer gibt es NUR über diese Serverfunktionen.
-- Die App kann keine fremden Profile, Likes oder Vorschläge direkt lesen.

-- ---------------------------------------------------------------
-- Neue Profil-Spalten
-- ---------------------------------------------------------------
alter table public.profiles
  add column account_status        text    not null default 'active' check (account_status in ('active', 'banned')),
  add column show_photos_unblurred boolean not null default false,
  add column is_demo               boolean not null default false,  -- erfundene Testprofile (vor Start löschen)
  add column is_tester             boolean not null default false,  -- darf Testprofile sehen
  add column timezone              text    not null default 'Europe/Zurich',
  add column discovery_filters     jsonb   not null default '{}'::jsonb;

-- Zeitzone muss eine echte sein (bestimmt, wann «Mitternacht» ist)
create function public.check_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger profiles_timezone before insert or update of timezone on public.profiles
  for each row execute function public.check_timezone();

-- Die App darf nur die Zeitzone und die Foto-Einstellung zusätzlich ändern.
-- Filter gehen über set_discovery_filters (prüft die Werte);
-- account_status, is_demo, is_tester nur die Verwaltung.
grant update (timezone, show_photos_unblurred) on public.profiles to authenticated;

-- ---------------------------------------------------------------
-- likes: Interesse oder Überspringen (eine Zeile pro Paar und Richtung)
-- ---------------------------------------------------------------
create type public.like_action as enum ('interest', 'pass');

create table public.likes (
  from_id    uuid not null references public.profiles (id) on delete cascade,
  to_id      uuid not null references public.profiles (id) on delete cascade,
  action     public.like_action not null,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index likes_to_idx on public.likes (to_id, action);

-- ---------------------------------------------------------------
-- matches: gegenseitiges Interesse (user_a ist immer die kleinere ID)
-- ---------------------------------------------------------------
create table public.matches (
  id           uuid primary key default gen_random_uuid(),
  user_a       uuid not null references public.profiles (id) on delete cascade,
  user_b       uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'active' check (status in ('active', 'waiting', 'ended')),
  created_at   timestamptz not null default now(),
  unmatched_at timestamptz,
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index matches_b_idx on public.matches (user_b);

-- ---------------------------------------------------------------
-- blocks: Blockierungen (wirken in beide Richtungen)
-- ---------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- ---------------------------------------------------------------
-- daily_suggestions: die Vorschläge eines Tages (bleiben bis Mitternacht fix)
-- ---------------------------------------------------------------
create table public.daily_suggestions (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  day          date not null,
  suggested_id uuid not null references public.profiles (id) on delete cascade,
  rank         smallint not null,
  created_at   timestamptz not null default now(),
  primary key (user_id, day, suggested_id)
);
create index daily_suggestions_suggested_idx on public.daily_suggestions (suggested_id);

-- ---------------------------------------------------------------
-- Row Level Security und Rechte
-- ---------------------------------------------------------------
alter table public.likes             enable row level security;
alter table public.matches           enable row level security;
alter table public.blocks            enable row level security;
alter table public.daily_suggestions enable row level security;

create policy "eigene Bewertungen lesen" on public.likes
  for select to authenticated using (from_id = (select auth.uid()));
create policy "eigene Matches lesen" on public.matches
  for select to authenticated using ((select auth.uid()) in (user_a, user_b));
create policy "eigene Blockierungen lesen" on public.blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
-- daily_suggestions: keine Richtlinie = für die App unsichtbar (nur über Funktionen)

revoke all on public.likes, public.matches, public.blocks, public.daily_suggestions from anon, authenticated;
grant select on public.likes, public.matches, public.blocks to authenticated;
-- Schreiben NUR über die Funktionen unten.

-- ---------------------------------------------------------------
-- Hilfsfunktionen (Schema private: über die Schnittstelle nicht erreichbar)
-- ---------------------------------------------------------------

-- Alter in Jahren (für Karte und Filter; das Geburtsdatum selbst verlässt nie den Server)
create function private.age_of(p_birthdate date) returns integer
language sql stable set search_path = '' as $$
  select extract(year from age(current_date, p_birthdate))::integer;
$$;

-- Heutiges Datum in der Zeitzone der Person
create function private.local_day(p_uid uuid) returns date
language sql stable set search_path = '' as $$
  select (now() at time zone coalesce((select timezone from public.profiles where id = p_uid), 'Europe/Zurich'))::date;
$$;

-- Darf v die Person c überhaupt sehen? (Regeln aus SPEC «Wer wen sieht»,
-- ohne Filter und ohne die 30-Tage-Regel)
create function private.visible_pair(p_v uuid, p_c uuid) returns boolean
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
       and not c.is_paused                                           -- keine pausierten Konten
       and u.phone_confirmed_at is not null                          -- Telefon bestätigt
       and public.is_adult(c.birthdate)                              -- ab 18
       and public.profile_is_complete(c)                             -- vollständig, mind. 1 Foto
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

-- Ist p_c heute für p_v vorgeschlagen und noch nicht bewertet?
create function private.open_suggestion(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.daily_suggestions ds
     where ds.user_id = p_v and ds.suggested_id = p_c and ds.day = private.local_day(p_v)
       and not exists (select 1 from public.likes l
                        where l.from_id = p_v and l.to_id = p_c and l.created_at >= ds.created_at)
  );
$$;

-- Angemeldete Person mit vollständigem, aktivem Profil, sonst Fehler
create function private.require_active_user() returns uuid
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
  if not public.profile_is_complete(p) then
    raise exception 'profile_incomplete' using errcode = 'check_violation';
  end if;
  return v_uid;
end $$;

-- Kartendaten: nur freigegebene Felder, nie Geburtsdatum, Telefon, Mahr
create function private.cards(p_viewer uuid, p_ids uuid[])
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[]
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.first_name, private.age_of(c.birthdate), c.city, c.country, c.nationality,
         c.job, c.education, c.height_cm, c.weight_kg,
         c.marital_status, c.children, c.marriage_timing, c.relocate, c.languages,
         c.about, c.ideal_partner, c.cover, c.income_range,
         c.verified_level, c.created_at > now() - interval '14 days', c.is_demo,
         m.percent, m.topics
    from public.profiles c
    cross join lateral public.value_match(p_viewer, c.id) m
   where c.id = any(p_ids);
$$;

revoke all on function private.age_of(date) from public, anon, authenticated;
revoke all on function private.local_day(uuid) from public, anon, authenticated;
revoke all on function private.visible_pair(uuid, uuid) from public, anon, authenticated;
revoke all on function private.open_suggestion(uuid, uuid) from public, anon, authenticated;
revoke all on function private.require_active_user() from public, anon, authenticated;
revoke all on function private.cards(uuid, uuid[]) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Tagesvorschläge
-- Gleicher Tag = gleiche Auswahl. Erst um Mitternacht (Ortszeit) neu.
-- Reihenfolge: höchste Werte-Übereinstimmung zuerst (ohne Fragebogen zählt 50),
-- etwas Zufall, kleiner Vorteil für neue Profile.
-- ---------------------------------------------------------------
create function public.get_daily_suggestions()
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[], rank smallint, my_action public.like_action
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v       public.profiles;
  v_day   date;
  v_limit integer;
  v_have  integer;
  f       jsonb;
begin
  -- gleichzeitige Aufrufe derselben Person nacheinander abarbeiten
  perform pg_advisory_xact_lock(hashtextextended('daily:' || v_uid::text, 0));

  select * into v from public.profiles p where p.id = v_uid;
  v_day := private.local_day(v_uid);
  select (value #>> '{}')::integer into v_limit from public.app_config
   where key = case when v.is_gold then 'daily_gold' else 'daily_free' end;
  f := v.discovery_filters;

  -- Unbewertete Vorschläge, die nicht mehr sichtbar sind (pausiert, blockiert …), entfernen
  delete from public.daily_suggestions ds
   where ds.user_id = v_uid and ds.day = v_day
     and private.open_suggestion(v_uid, ds.suggested_id)
     and not private.visible_pair(v_uid, ds.suggested_id);

  select count(*) into v_have from public.daily_suggestions ds where ds.user_id = v_uid and ds.day = v_day;

  if v_have < v_limit then
    insert into public.daily_suggestions (user_id, day, suggested_id, rank)
    select v_uid, v_day, x.cid, (v_have + row_number() over (order by x.score desc))::smallint
      from (
        select c.id as cid,
               coalesce(m.percent, 50) + random() * 20
                 + case when c.created_at > now() - interval '14 days' then 10 else 0 end as score
          from public.profiles c
          cross join lateral public.value_match(v_uid, c.id) m
         where c.gender <> v.gender
           and private.visible_pair(v_uid, c.id)
           -- heute schon vorgeschlagen
           and not exists (select 1 from public.daily_suggestions ds
                            where ds.user_id = v_uid and ds.day = v_day and ds.suggested_id = c.id)
           -- in den letzten 30 Tagen bewertet
           and not exists (select 1 from public.likes l
                            where l.from_id = v_uid and l.to_id = c.id
                              and l.created_at > now() - interval '30 days')
           -- schon ein Match (auch beendet)
           and not exists (select 1 from public.matches mt
                            where mt.user_a = least(v_uid, c.id) and mt.user_b = greatest(v_uid, c.id))
           -- Filter: Alter, Länder, Zivilstand
           and private.age_of(c.birthdate) between coalesce((f ->> 'age_min')::integer, 18)
                                               and coalesce((f ->> 'age_max')::integer, 99)
           and (not (f ? 'countries') or c.country in (select jsonb_array_elements_text(f -> 'countries')))
           and (not (f ? 'marital') or c.marital_status::text in (select jsonb_array_elements_text(f -> 'marital')))
         order by score desc
         limit v_limit - v_have
      ) x;
  end if;

  return query
    select k.*, ds.rank,
           (select l.action from public.likes l
             where l.from_id = v_uid and l.to_id = ds.suggested_id and l.created_at >= ds.created_at)
      from public.daily_suggestions ds
      join lateral private.cards(v_uid, array[ds.suggested_id]) k on true
     where ds.user_id = v_uid and ds.day = v_day
     order by ds.rank;
end $$;

-- ---------------------------------------------------------------
-- Filter setzen (Alter 18–99, Länder, Zivilstand); leeres Objekt = keine Filter.
-- Heutige, noch unbewertete Vorschläge werden danach neu gezogen.
-- ---------------------------------------------------------------
create function public.set_discovery_filters(p_filters jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
  v_min integer;
  v_max integer;
  v_out jsonb := '{}'::jsonb;
  k     text;
begin
  if p_filters is null or jsonb_typeof(p_filters) <> 'object' then
    raise exception 'invalid_filters' using errcode = 'check_violation';
  end if;
  for k in select jsonb_object_keys(p_filters) loop
    if k not in ('age_min', 'age_max', 'countries', 'marital') then
      raise exception 'invalid_filters' using errcode = 'check_violation';
    end if;
  end loop;

  begin
    v_min := coalesce((p_filters ->> 'age_min')::integer, 18);
    v_max := coalesce((p_filters ->> 'age_max')::integer, 99);
  exception when others then
    raise exception 'invalid_filters' using errcode = 'check_violation';
  end;
  if v_min < 18 or v_max > 99 or v_min > v_max then
    raise exception 'invalid_filters' using errcode = 'check_violation';
  end if;
  if p_filters ? 'age_min' then v_out := v_out || jsonb_build_object('age_min', v_min); end if;
  if p_filters ? 'age_max' then v_out := v_out || jsonb_build_object('age_max', v_max); end if;

  if p_filters ? 'countries' then
    if jsonb_typeof(p_filters -> 'countries') <> 'array'
       or jsonb_array_length(p_filters -> 'countries') > 60
       or exists (select 1 from jsonb_array_elements(p_filters -> 'countries') e
                   where jsonb_typeof(e) <> 'string' or e #>> '{}' !~ '^[A-Z]{2}$') then
      raise exception 'invalid_filters' using errcode = 'check_violation';
    end if;
    -- leere Liste = alle Länder
    if jsonb_array_length(p_filters -> 'countries') > 0 then
      v_out := v_out || jsonb_build_object('countries',
        (select jsonb_agg(distinct e #>> '{}') from jsonb_array_elements(p_filters -> 'countries') e));
    end if;
  end if;

  if p_filters ? 'marital' then
    if jsonb_typeof(p_filters -> 'marital') <> 'array'
       or exists (select 1 from jsonb_array_elements(p_filters -> 'marital') e
                   where jsonb_typeof(e) <> 'string'
                      or e #>> '{}' not in ('single', 'divorced', 'widowed')) then
      raise exception 'invalid_filters' using errcode = 'check_violation';
    end if;
    if jsonb_array_length(p_filters -> 'marital') > 0 then
      v_out := v_out || jsonb_build_object('marital',
        (select jsonb_agg(distinct e #>> '{}') from jsonb_array_elements(p_filters -> 'marital') e));
    end if;
  end if;

  update public.profiles set discovery_filters = v_out where id = v_uid;

  delete from public.daily_suggestions ds
   where ds.user_id = v_uid and ds.day = private.local_day(v_uid)
     and private.open_suggestion(v_uid, ds.suggested_id);

  return v_out;
end $$;

-- ---------------------------------------------------------------
-- Interesse zeigen. Nur für heutige, noch offene Vorschläge.
-- Hat die andere Person schon Interesse gezeigt → Match.
-- ---------------------------------------------------------------
create function public.express_interest(p_to uuid)
returns table (matched boolean, match_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_match uuid;
begin
  if not private.open_suggestion(v_uid, p_to) or not private.visible_pair(v_uid, p_to) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;

  insert into public.likes (from_id, to_id, action) values (v_uid, p_to, 'interest')
  on conflict (from_id, to_id) do update set action = 'interest', created_at = now();

  if exists (select 1 from public.likes l
              where l.from_id = p_to and l.to_id = v_uid and l.action = 'interest') then
    insert into public.matches (user_a, user_b) values (least(v_uid, p_to), greatest(v_uid, p_to))
    on conflict (user_a, user_b) do nothing;
    select m.id into v_match from public.matches m
     where m.user_a = least(v_uid, p_to) and m.user_b = greatest(v_uid, p_to);
  end if;

  return query select v_match is not null, v_match;
end $$;

-- Überspringen. Nur für heutige, noch offene Vorschläge.
create function public.skip_profile(p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not private.open_suggestion(v_uid, p_to) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  insert into public.likes (from_id, to_id, action) values (v_uid, p_to, 'pass')
  on conflict (from_id, to_id) do update set action = 'pass', created_at = now();
end $$;

-- ---------------------------------------------------------------
-- Meine Matches (ohne beendete und ohne blockierte)
-- ---------------------------------------------------------------
create function public.get_matches()
returns table (
  match_id uuid, status text, matched_at timestamptz,
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[]
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  return query
    select m.id, m.status, m.created_at, k.*
      from public.matches m
      cross join lateral (select case when m.user_a = v_uid then m.user_b else m.user_a end as other) o
      join public.profiles c on c.id = o.other and c.account_status = 'active'
      join lateral private.cards(v_uid, array[o.other]) k on true
     where v_uid in (m.user_a, m.user_b)
       and m.status <> 'ended' and m.unmatched_at is null
       and not exists (select 1 from public.blocks b
                        where (b.blocker_id = v_uid and b.blocked_id = o.other)
                           or (b.blocker_id = o.other and b.blocked_id = v_uid))
     order by m.created_at desc;
end $$;

-- ---------------------------------------------------------------
-- Blockieren: beendet einen bestehenden Match sofort
-- (Melden-Screen folgt in Etappe 5)
-- ---------------------------------------------------------------
create function public.block_user(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;
  if p_id is null or p_id = v_uid or not exists (select 1 from public.profiles where id = p_id) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  insert into public.blocks (blocker_id, blocked_id) values (v_uid, p_id) on conflict do nothing;
  update public.matches set status = 'ended', unmatched_at = coalesce(unmatched_at, now())
   where user_a = least(v_uid, p_id) and user_b = greatest(v_uid, p_id);
end $$;

-- Nur angemeldete Personen dürfen diese Funktionen aufrufen
revoke all on function public.get_daily_suggestions() from public, anon;
revoke all on function public.set_discovery_filters(jsonb) from public, anon;
revoke all on function public.express_interest(uuid) from public, anon;
revoke all on function public.skip_profile(uuid) from public, anon;
revoke all on function public.get_matches() from public, anon;
revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.check_timezone() from public, anon, authenticated;
grant execute on function public.get_daily_suggestions() to authenticated;
grant execute on function public.set_discovery_filters(jsonb) to authenticated;
grant execute on function public.express_interest(uuid) to authenticated;
grant execute on function public.skip_profile(uuid) to authenticated;
grant execute on function public.get_matches() to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
