-- Etappe 6.5: Gold-Funktionen
-- * «Wer hat Interesse gezeigt»: Anzahl für alle, Liste nur mit Gold. Gold kann direkt antworten
--   (Interesse → Match, oder überspringen). Fotos dort wie bei Vorschlägen (unscharf, ausser freigegeben).
-- * Erweiterte Filter (nur Gold): Nationalität, Kinder, Heiratszeitpunkt, Umzug;
--   Männer zusätzlich Bedeckung, Frauen zusätzlich Grösse. Endet Gold, wirken sie nicht mehr.

-- ---------------------------------------------------------------
-- Hat c mir (v) Interesse gezeigt, und ich habe seither nicht geantwortet, kein Match?
-- ---------------------------------------------------------------
create function private.open_admirer(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.likes l
     where l.from_id = p_c and l.to_id = p_v and l.action = 'interest'
       and not exists (select 1 from public.likes mine
                        where mine.from_id = p_v and mine.to_id = p_c and mine.created_at >= l.created_at)
       and not exists (select 1 from public.matches m
                        where m.user_a = least(p_v, p_c) and m.user_b = greatest(p_v, p_c))
  );
$$;

-- Dasselbe, aber nur wenn v Gold hat (nur dann darf v die Person sehen und antworten)
create function private.gold_admirer(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_gold from public.profiles p where p.id = p_v), false)
     and private.open_admirer(p_v, p_c);
$$;

-- Gold-Filter auf ein Profil anwenden (fehlende Schlüssel = alle)
create function private.gold_filter_ok(c public.profiles, f jsonb) returns boolean
language sql stable set search_path = '' as $$
  select (not (f ? 'nationalities') or c.nationality in (select jsonb_array_elements_text(f -> 'nationalities')))
     and (not (f ? 'children') or (f ->> 'children' = 'none' and c.children = 0)
                               or (f ->> 'children' = 'has' and c.children > 0))
     and (not (f ? 'timing') or c.marriage_timing::text in (select jsonb_array_elements_text(f -> 'timing')))
     and (not (f ? 'relocate') or c.relocate::text in (select jsonb_array_elements_text(f -> 'relocate')))
     and (not (f ? 'cover') or c.cover::text in (select jsonb_array_elements_text(f -> 'cover')))
     and (not (f ? 'height_min') or c.height_cm >= (f ->> 'height_min')::integer)
     and (not (f ? 'height_max') or c.height_cm <= (f ->> 'height_max')::integer);
$$;

revoke all on function private.open_admirer(uuid, uuid) from public, anon, authenticated;
revoke all on function private.gold_admirer(uuid, uuid) from public, anon, authenticated;
revoke all on function private.gold_filter_ok(public.profiles, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Wer hat Interesse gezeigt: Anzahl (für alle) und Liste (nur Gold)
-- ---------------------------------------------------------------
create function public.get_admirer_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  return (select count(*) from public.likes l
           where l.to_id = v_uid and l.action = 'interest'
             and private.open_admirer(v_uid, l.from_id)
             and private.visible_pair(v_uid, l.from_id))::integer;
end $$;

create function public.get_admirers()
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[], liked_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  if not coalesce((select p.is_gold from public.profiles p where p.id = v_uid), false) then
    raise exception 'gold_required' using errcode = 'insufficient_privilege';
  end if;
  return query
    select k.*, l.created_at
      from public.likes l
      join lateral private.cards(v_uid, array[l.from_id]) k on true
     where l.to_id = v_uid and l.action = 'interest'
       and private.open_admirer(v_uid, l.from_id)
       and private.visible_pair(v_uid, l.from_id)
     order by l.created_at desc
     limit 100;
end $$;

revoke all on function public.get_admirer_count() from public, anon;
revoke all on function public.get_admirers() from public, anon;
grant execute on function public.get_admirer_count() to authenticated;
grant execute on function public.get_admirers() to authenticated;

-- ---------------------------------------------------------------
-- Filter setzen: Grundfilter für alle, erweiterte Filter nur mit Gold.
-- Bedeckung nur für Männer (sie sehen Frauen), Grösse nur für Frauen (sie sehen Männer).
-- ---------------------------------------------------------------
create or replace function public.set_discovery_filters(p_filters jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := private.require_active_user();
  v      public.profiles;
  v_min  integer;
  v_max  integer;
  v_out  jsonb := '{}'::jsonb;
  k      text;
  v_list jsonb;
begin
  select * into v from public.profiles p where p.id = v_uid;
  if p_filters is null or jsonb_typeof(p_filters) <> 'object' then
    raise exception 'invalid_filters' using errcode = 'check_violation';
  end if;
  for k in select jsonb_object_keys(p_filters) loop
    if k not in ('age_min', 'age_max', 'countries', 'marital',
                 'nationalities', 'children', 'timing', 'relocate', 'cover', 'height_min', 'height_max') then
      raise exception 'invalid_filters' using errcode = 'check_violation';
    end if;
    if k in ('nationalities', 'children', 'timing', 'relocate', 'cover', 'height_min', 'height_max')
       and not v.is_gold then
      raise exception 'gold_required' using errcode = 'insufficient_privilege';
    end if;
    if (k = 'cover' and v.gender <> 'male') or (k in ('height_min', 'height_max') and v.gender <> 'female') then
      raise exception 'invalid_filters' using errcode = 'check_violation';
    end if;
  end loop;

  -- Alter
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

  -- Grösse (cm)
  begin
    v_min := coalesce((p_filters ->> 'height_min')::integer, 140);
    v_max := coalesce((p_filters ->> 'height_max')::integer, 220);
  exception when others then
    raise exception 'invalid_filters' using errcode = 'check_violation';
  end;
  if v_min < 140 or v_max > 220 or v_min > v_max then
    raise exception 'invalid_filters' using errcode = 'check_violation';
  end if;
  if p_filters ? 'height_min' then v_out := v_out || jsonb_build_object('height_min', v_min); end if;
  if p_filters ? 'height_max' then v_out := v_out || jsonb_build_object('height_max', v_max); end if;

  -- Ländercodes (Wohnland, Nationalität)
  foreach k in array array['countries', 'nationalities'] loop
    if p_filters ? k then
      v_list := p_filters -> k;
      if jsonb_typeof(v_list) <> 'array' or jsonb_array_length(v_list) > 60
         or exists (select 1 from jsonb_array_elements(v_list) e
                     where jsonb_typeof(e) <> 'string' or e #>> '{}' !~ '^[A-Z]{2}$') then
        raise exception 'invalid_filters' using errcode = 'check_violation';
      end if;
      if jsonb_array_length(v_list) > 0 then   -- leere Liste = alle
        v_out := v_out || jsonb_build_object(k, (select jsonb_agg(distinct e #>> '{}') from jsonb_array_elements(v_list) e));
      end if;
    end if;
  end loop;

  -- Auswahllisten mit festen Werten
  foreach k in array array['marital', 'timing', 'relocate', 'cover'] loop
    if p_filters ? k then
      v_list := p_filters -> k;
      if jsonb_typeof(v_list) <> 'array'
         or exists (select 1 from jsonb_array_elements(v_list) e
                     where jsonb_typeof(e) <> 'string'
                        or e #>> '{}' not in (select unnest(case k
                             when 'marital'  then array['single', 'divorced', 'widowed']
                             when 'timing'   then array['within_6_months', 'within_1_year', 'within_2_years', 'not_sure']
                             when 'relocate' then array['yes', 'maybe', 'no']
                             else                 array['none', 'hijab', 'niqab'] end))) then
        raise exception 'invalid_filters' using errcode = 'check_violation';
      end if;
      if jsonb_array_length(v_list) > 0 then
        v_out := v_out || jsonb_build_object(k, (select jsonb_agg(distinct e #>> '{}') from jsonb_array_elements(v_list) e));
      end if;
    end if;
  end loop;

  -- Kinder: none = nur ohne Kinder, has = nur mit Kindern
  if p_filters ? 'children' then
    if jsonb_typeof(p_filters -> 'children') <> 'string' or p_filters ->> 'children' not in ('none', 'has') then
      raise exception 'invalid_filters' using errcode = 'check_violation';
    end if;
    v_out := v_out || jsonb_build_object('children', p_filters ->> 'children');
  end if;

  update public.profiles set discovery_filters = v_out where id = v_uid;

  delete from public.daily_suggestions ds
   where ds.user_id = v_uid and ds.day = private.local_day(v_uid)
     and private.open_suggestion(v_uid, ds.suggested_id);

  return v_out;
end $$;

-- ---------------------------------------------------------------
-- Tagesvorschläge: zusätzlich Gold-Filter
-- ---------------------------------------------------------------
create or replace function public.get_daily_suggestions()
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
           -- Grundfilter: Alter, Länder, Zivilstand
           and private.age_of(c.birthdate) between coalesce((f ->> 'age_min')::integer, 18)
                                               and coalesce((f ->> 'age_max')::integer, 99)
           and (not (f ? 'countries') or c.country in (select jsonb_array_elements_text(f -> 'countries')))
           and (not (f ? 'marital') or c.marital_status::text in (select jsonb_array_elements_text(f -> 'marital')))
           -- Gold-Filter (nur solange Gold aktiv ist)
           and (not v.is_gold or private.gold_filter_ok(c, f))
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
-- Antworten: auch auf «Wer hat Interesse gezeigt» (nur Gold)
-- ---------------------------------------------------------------
create or replace function public.express_interest(p_to uuid)
returns table (matched boolean, match_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_match uuid;
begin
  if not (private.open_suggestion(v_uid, p_to) or private.gold_admirer(v_uid, p_to))
     or not private.visible_pair(v_uid, p_to) then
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

create or replace function public.skip_profile(p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not (private.open_suggestion(v_uid, p_to) or private.gold_admirer(v_uid, p_to)) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  insert into public.likes (from_id, to_id, action) values (v_uid, p_to, 'pass')
  on conflict (from_id, to_id) do update set action = 'pass', created_at = now();
end $$;

-- ---------------------------------------------------------------
-- Fotos: Gold sieht die Fotos derer, die Interesse zeigten (wie bei Vorschlägen)
-- ---------------------------------------------------------------
create or replace function public.photo_access(p_viewer uuid, p_owners uuid[])
returns table (owner_id uuid, photo_id uuid, "position" smallint, status public.photo_status,
               full_path text, blur_path text)
language sql stable security definer set search_path = '' as $$
  with viewer as (
    select v.id from public.profiles v where v.id = p_viewer and v.account_status = 'active'
  ), owners as (
    select o.id,
           o.show_photos_unblurred,
           case
             when o.id = p_viewer then 'self'
             when exists (
               select 1 from public.matches m
                where m.user_a = least(p_viewer, o.id) and m.user_b = greatest(p_viewer, o.id)
                  and m.status <> 'ended' and m.unmatched_at is null)
              and o.account_status = 'active'
              and not exists (select 1 from public.blocks b
                               where (b.blocker_id = p_viewer and b.blocked_id = o.id)
                                  or (b.blocker_id = o.id and b.blocked_id = p_viewer))
               then 'match'
             when private.gold_admirer(p_viewer, o.id)
              and private.visible_pair(p_viewer, o.id)
               then 'suggestion'                                   -- Gold: wer mir Interesse zeigte (gleiche Regeln wie Vorschlag)
             when exists (
               select 1 from public.daily_suggestions ds
                where ds.user_id = p_viewer and ds.suggested_id = o.id
                  and ds.day = private.local_day(p_viewer))
              and private.visible_pair(p_viewer, o.id)
               then 'suggestion'
           end as relation
      from public.profiles o
     where o.id = any(p_owners) and exists (select 1 from viewer)
  )
  select ph.user_id, ph.id, ph.position, ph.moderation_status,
         case when o.relation in ('self', 'match')
                or (o.relation = 'suggestion' and o.show_photos_unblurred) then ph.path_full end,
         case when o.relation = 'self'
                or (o.relation = 'suggestion' and not o.show_photos_unblurred) then ph.path_blur end
    from owners o
    join public.photos ph on ph.user_id = o.id
   where o.relation is not null
     and (o.relation = 'self' or ph.moderation_status = 'approved')
   order by ph.user_id, ph.position;
$$;
