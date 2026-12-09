-- =================================================================
-- Gesperrte Vorschläge (Gold-Anreiz)
--
-- Neue Tageszahlen:
--   Mein Filter:  gratis 10 (davon 5 offen, 5 gesperrt), Gold 25 (alle offen)
--   Ausserhalb:   gratis 5  (davon 3 offen, 2 gesperrt), Gold 10 (alle offen)
--
-- «Gesperrt» heisst: Der Server gibt für diese Karte KEINE Profildaten
-- heraus (kein Name, keine ID, keine Fotos). Interesse und Überspringen
-- sind gesperrt. Mit Gold sind sofort alle offen.
-- Fotos bleiben für alle (auch Gold) unscharf bis zum gegenseitigen Interesse.
-- =================================================================

update public.app_config set value = '10' where key = 'daily_free';
update public.app_config set value = '5'  where key = 'daily_outside_free';
insert into public.app_config (key, value) values
  ('open_free', '5'),
  ('open_outside_free', '3')
on conflict (key) do update set value = excluded.value;

-- Ist der heutige Vorschlag p_c für p_v gesperrt?
-- (ohne Gold und Position im Stapel grösser als die offene Anzahl)
create function private.suggestion_locked(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not v.is_gold
           and x.pos > coalesce((select (c.value #>> '{}')::integer from public.app_config c
                                  where c.key = case x.stack when 'filter' then 'open_free' else 'open_outside_free' end), 0)
      from (select ds.suggested_id, ds.stack,
                   row_number() over (partition by ds.stack order by ds.rank) as pos
              from public.daily_suggestions ds
             where ds.user_id = p_v and ds.day = private.local_day(p_v)) x
      join public.profiles v on v.id = p_v
     where x.suggested_id = p_c
  ), false);
$$;
revoke all on function private.suggestion_locked(uuid, uuid) from public, anon, authenticated;

-- Rückgabe bekommt die Spalte «locked»: dafür neu anlegen
drop function public.get_daily_suggestions();
drop function public.get_outside_suggestions();

create function private.stack_rows(p_uid uuid, p_stack text)
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[], rank smallint, my_action public.like_action, locked boolean
)
language sql stable security definer set search_path = '' as $$
  select k.*, s.rank,
         case when not s.lk then
           (select l.action from public.likes l
             where l.from_id = p_uid and l.to_id = s.suggested_id and l.created_at >= s.created_at) end,
         s.lk
    from (select ds.*, private.suggestion_locked(p_uid, ds.suggested_id) as lk
            from public.daily_suggestions ds
           where ds.user_id = p_uid and ds.day = private.local_day(p_uid) and ds.stack = p_stack) s
    -- gesperrt: keine Kartendaten (alle Spalten leer)
    left join lateral private.cards(p_uid, array[s.suggested_id]) k on not s.lk
   order by s.rank;
$$;
revoke all on function private.stack_rows(uuid, text) from public, anon, authenticated;

create function public.get_daily_suggestions()
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[], rank smallint, my_action public.like_action, locked boolean
)
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  perform private.fill_suggestions(v_uid, 'filter');
  return query select * from private.stack_rows(v_uid, 'filter');
end $$;
revoke all on function public.get_daily_suggestions() from public, anon;
grant execute on function public.get_daily_suggestions() to authenticated;

create function public.get_outside_suggestions()
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[], rank smallint, my_action public.like_action, locked boolean
)
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  perform private.fill_suggestions(v_uid, 'outside');
  return query select * from private.stack_rows(v_uid, 'outside');
end $$;
revoke all on function public.get_outside_suggestions() from public, anon;
grant execute on function public.get_outside_suggestions() to authenticated;

-- Interesse / Überspringen: gesperrte Vorschläge nicht
create or replace function public.express_interest(p_to uuid)
returns table (matched boolean, match_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_match uuid;
begin
  if not (private.open_suggestion(v_uid, p_to) or private.gold_admirer(v_uid, p_to))
     or not private.visible_pair(v_uid, p_to)
     or (private.suggestion_locked(v_uid, p_to) and not private.gold_admirer(v_uid, p_to)) then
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
  if not (private.open_suggestion(v_uid, p_to) or private.gold_admirer(v_uid, p_to))
     or (private.suggestion_locked(v_uid, p_to) and not private.gold_admirer(v_uid, p_to)) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  insert into public.likes (from_id, to_id, action) values (v_uid, p_to, 'pass')
  on conflict (from_id, to_id) do update set action = 'pass', created_at = now();
end $$;

-- Fotos: gesperrte Vorschläge bekommen keine Foto-Links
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
              and not private.suggestion_locked(p_viewer, o.id)   -- gesperrt: keine Fotos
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
