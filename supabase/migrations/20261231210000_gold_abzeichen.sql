-- =================================================================
-- Gold-Abzeichen: Andere sehen, ob eine Person bezahltes Gold hat.
-- Neue Spalte «is_gold» in allen Profilkarten (Entdecken, Ausserhalb,
-- Wer hat Interesse, Matches). Nur bezahltes Gold (profiles.is_gold);
-- der Gratis-Ghost für Frauen zählt nicht. Gesperrte Karten bleiben leer.
-- Rückgabe ändert sich: Funktionen neu anlegen.
-- =================================================================

drop function public.get_daily_suggestions();
drop function public.get_outside_suggestions();
drop function public.get_admirers();
drop function public.get_matches();
drop function private.stack_rows(uuid, text);
drop function private.cards(uuid, uuid[]);

create function private.cards(p_viewer uuid, p_ids uuid[])
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
  percent integer, topics text[]
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.first_name, private.age_of(c.birthdate), c.city, c.country, c.nationality,
         c.job, c.education, c.height_cm, c.weight_kg,
         c.marital_status, c.children, c.marriage_timing, c.relocate, c.languages,
         c.about, c.ideal_partner, c.cover, c.income_range,
         c.verified_level, c.created_at > now() - interval '14 days', c.is_demo, c.is_gold,
         m.percent, m.topics
    from public.profiles c
    cross join lateral public.value_match(p_viewer, c.id) m
   where c.id = any(p_ids);
$$;
revoke all on function private.cards(uuid, uuid[]) from public, anon, authenticated;

create function private.stack_rows(p_uid uuid, p_stack text)
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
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
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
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
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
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

create function public.get_admirers()
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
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
    select k.*, a.created_at
      from (select l.from_id, l.created_at from public.likes l
             where l.to_id = v_uid and l.action = 'interest'
               and l.created_at > now() - interval '90 days'
               and private.open_admirer(v_uid, l.from_id)
               and private.visible_pair(v_uid, l.from_id)
             order by l.created_at desc
             limit 100) a
      join lateral private.cards(v_uid, array[a.from_id]) k on true
     order by a.created_at desc;
end $$;
revoke all on function public.get_admirers() from public, anon;
grant execute on function public.get_admirers() to authenticated;

create function public.get_matches()
returns table (
  match_id uuid, status text, matched_at timestamptz,
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
  percent integer, topics text[],
  last_message_at timestamptz, last_message_type public.message_type, last_message_body text,
  last_message_hidden boolean, last_from_me boolean, unread_count integer,
  last_message_farewell boolean, ended_at timestamptz, end_reason text, ended_by_me boolean,
  ends_at timestamptz, warn_at timestamptz
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_quiet integer := private.cfg_int('focus_quiet_days', 14);
  v_warn  integer := private.cfg_int('focus_reminder_days', 3);
  v_keep  integer := private.cfg_int('focus_ended_visible_days', 7);
begin
  return query
    select m.id, m.status, m.created_at, k.*,
           lm.created_at, lm.type, lm.body, lm.hidden_kind is not null, lm.sender_id = v_uid,
           (select count(*)::integer from public.messages u
             where u.match_id = m.id and u.sender_id <> v_uid
               and u.created_at > coalesce((select r.last_read_at from public.chat_reads r
                                             where r.match_id = m.id and r.user_id = v_uid), '-infinity')),
           lm.farewell, m.ended_at, m.end_reason, m.ended_by = v_uid,
           case when m.status = 'active'
                then greatest(m.active_since, m.created_at, lm.created_at) + make_interval(days => v_quiet) end,
           case when m.status = 'active'
                then greatest(m.active_since, m.created_at, lm.created_at) + make_interval(days => v_quiet - v_warn) end
      from public.matches m
      cross join lateral (select case when m.user_a = v_uid then m.user_b else m.user_a end as other) o
      join public.profiles c on c.id = o.other and c.account_status = 'active'
      join lateral private.cards(v_uid, array[o.other]) k on true
      left join lateral (select x.created_at, x.type, x.body, x.hidden_kind, x.sender_id, x.farewell
                           from public.messages x where x.match_id = m.id
                          order by x.created_at desc limit 1) lm on true
     where v_uid in (m.user_a, m.user_b)
       and m.unmatched_at is null
       and (m.status <> 'ended'
            or (m.end_reason is not null and m.ended_at > now() - make_interval(days => v_keep)))
       and not exists (select 1 from public.blocks b
                        where (b.blocker_id = v_uid and b.blocked_id = o.other)
                           or (b.blocker_id = o.other and b.blocked_id = v_uid))
     order by coalesce(lm.created_at, m.created_at) desc;
end $$;
revoke all on function public.get_matches() from public, anon;
grant execute on function public.get_matches() to authenticated;
