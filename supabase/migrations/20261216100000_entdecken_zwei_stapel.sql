-- =================================================================
-- Entdecken: Zähler und zweiter Stapel «Ausserhalb meines Filters»
--
-- A) get_discover_counts(): wie viele Personen (anderes Geschlecht) gerade
--    sichtbar sind – und wie viele davon zum eigenen Filter passen.
-- B) Zweiter Tagesstapel mit Personen, die NICHT zum Filter passen.
--    Eigene Tagesgrenze (gratis 3, Gold 10). Ohne Filter ist er leer.
-- =================================================================

alter table public.daily_suggestions
  add column stack text not null default 'filter' check (stack in ('filter', 'outside'));

insert into public.app_config (key, value) values
  ('daily_outside_free', '3'),
  ('daily_outside_gold', '10')
on conflict (key) do nothing;

-- Passt c zu den Filtern von v? (Grundfilter + Gold-Filter, solange Gold aktiv)
create function private.filter_ok(v public.profiles, c public.profiles) returns boolean
language sql stable set search_path = '' as $$
  select private.age_of(c.birthdate) between coalesce((v.discovery_filters ->> 'age_min')::integer, 18)
                                         and coalesce((v.discovery_filters ->> 'age_max')::integer, 99)
     and (not (v.discovery_filters ? 'countries')
          or c.country in (select jsonb_array_elements_text(v.discovery_filters -> 'countries')))
     and (not (v.discovery_filters ? 'marital')
          or c.marital_status::text in (select jsonb_array_elements_text(v.discovery_filters -> 'marital')))
     and (not v.is_gold or private.gold_filter_ok(c, v.discovery_filters));
$$;
revoke all on function private.filter_ok(public.profiles, public.profiles) from public, anon, authenticated;

-- Füllt den Stapel p_stack für heute bis zur Tagesgrenze auf
create function private.fill_suggestions(p_uid uuid, p_stack text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v       public.profiles;
  v_day   date := private.local_day(p_uid);
  v_limit integer;
  v_have  integer;
begin
  -- gleichzeitige Aufrufe derselben Person nacheinander abarbeiten
  perform pg_advisory_xact_lock(hashtextextended('daily:' || p_uid::text, 0));

  select * into v from public.profiles p where p.id = p_uid;
  select (value #>> '{}')::integer into v_limit from public.app_config
   where key = case
     when p_stack = 'filter'  then case when v.is_gold then 'daily_gold' else 'daily_free' end
     else case when v.is_gold then 'daily_outside_gold' else 'daily_outside_free' end end;

  -- Unbewertete Vorschläge, die nicht mehr sichtbar sind (pausiert, blockiert …), entfernen
  delete from public.daily_suggestions ds
   where ds.user_id = p_uid and ds.day = v_day and ds.stack = p_stack
     and private.open_suggestion(p_uid, ds.suggested_id)
     and not private.visible_pair(p_uid, ds.suggested_id);

  select count(*) into v_have from public.daily_suggestions ds
   where ds.user_id = p_uid and ds.day = v_day and ds.stack = p_stack;

  if v_have >= coalesce(v_limit, 0) then return; end if;

  insert into public.daily_suggestions (user_id, day, suggested_id, rank, stack)
  select p_uid, v_day, x.cid, (v_have + row_number() over (order by x.score desc))::smallint, p_stack
    from (
      select c.id as cid,
             coalesce(m.percent, 50) + random() * 20
               + case when c.created_at > now() - interval '14 days' then 10 else 0 end as score
        from public.profiles c
        cross join lateral public.value_match(p_uid, c.id) m
       where c.gender <> v.gender
         and private.visible_pair(p_uid, c.id)
         -- heute schon vorgeschlagen (in einem der beiden Stapel)
         and not exists (select 1 from public.daily_suggestions ds
                          where ds.user_id = p_uid and ds.day = v_day and ds.suggested_id = c.id)
         -- in den letzten 30 Tagen bewertet
         and not exists (select 1 from public.likes l
                          where l.from_id = p_uid and l.to_id = c.id
                            and l.created_at > now() - interval '30 days')
         -- schon ein Match (auch beendet)
         and not exists (select 1 from public.matches mt
                          where mt.user_a = least(p_uid, c.id) and mt.user_b = greatest(p_uid, c.id))
         -- Stapel: im Filter oder ausserhalb
         and private.filter_ok(v, c) = (p_stack = 'filter')
       order by score desc
       limit v_limit - v_have
    ) x;
end $$;
revoke all on function private.fill_suggestions(uuid, text) from public, anon, authenticated;

-- Tagesvorschläge (Filter-Stapel). Gleiche Rückgabe wie bisher.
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
declare v_uid uuid := private.require_active_user();
begin
  perform private.fill_suggestions(v_uid, 'filter');
  return query
    select k.*, ds.rank,
           (select l.action from public.likes l
             where l.from_id = v_uid and l.to_id = ds.suggested_id and l.created_at >= ds.created_at)
      from public.daily_suggestions ds
      join lateral private.cards(v_uid, array[ds.suggested_id]) k on true
     where ds.user_id = v_uid and ds.day = private.local_day(v_uid) and ds.stack = 'filter'
     order by ds.rank;
end $$;

-- Zweiter Stapel: Personen ausserhalb des eigenen Filters
create function public.get_outside_suggestions()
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
declare v_uid uuid := private.require_active_user();
begin
  perform private.fill_suggestions(v_uid, 'outside');
  return query
    select k.*, ds.rank,
           (select l.action from public.likes l
             where l.from_id = v_uid and l.to_id = ds.suggested_id and l.created_at >= ds.created_at)
      from public.daily_suggestions ds
      join lateral private.cards(v_uid, array[ds.suggested_id]) k on true
     where ds.user_id = v_uid and ds.day = private.local_day(v_uid) and ds.stack = 'outside'
     order by ds.rank;
end $$;
revoke all on function public.get_outside_suggestions() from public, anon;
grant execute on function public.get_outside_suggestions() to authenticated;

-- A) Zähler: sichtbar (anderes Geschlecht) und davon im Filter
create function public.get_discover_counts(out active integer, out in_filter integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
  v     public.profiles;
begin
  select * into v from public.profiles p where p.id = v_uid;
  select count(*)::integer, (count(*) filter (where private.filter_ok(v, c)))::integer
    into active, in_filter
    from public.profiles c
   where c.gender <> v.gender and private.visible_pair(v_uid, c.id);
end $$;
revoke all on function public.get_discover_counts() from public, anon;
grant execute on function public.get_discover_counts() to authenticated;

-- Filter ändern: nur offene Vorschläge des Filter-Stapels neu bestimmen
-- (sonst liesse sich der Aussen-Stapel durch Filterwechsel beliebig neu füllen)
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
     and ds.stack = 'filter'
     and private.open_suggestion(v_uid, ds.suggested_id);

  return v_out;
end $$;
