-- Fokus-Regel: Hinweis, bevor man Interesse zeigt (von der Gründerin freigegeben, ohne Boost)
--  * Wer schon alle Gespräche belegt hat (3), kann kein neues Interesse zeigen → App zeigt Hinweis
--    «Beende zuerst ein Gespräch freundlich». Überspringen geht weiterhin.
--  * Wartende Gespräche zählen nicht in der grünen/roten Zahl (man kann sie nicht öffnen).

-- App: Wie viele Gespräche sind belegt?
create function public.get_focus_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        v_active integer := private.focus_active_count(v_uid);
        v_max integer := private.cfg_int('max_active_conversations', 3);
begin
  return jsonb_build_object('active', v_active, 'max', v_max, 'full', v_active >= v_max);
end $$;
revoke all on function public.get_focus_status() from public, anon;
grant execute on function public.get_focus_status() to authenticated;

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
  -- Fokus-Regel: erst ein Gespräch beenden
  if private.focus_active_count(v_uid) >= private.cfg_int('max_active_conversations', 3) then
    raise exception 'focus_full' using errcode = 'check_violation';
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

create or replace function public.express_interest_with_note(p_to uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        v_note text := btrim(regexp_replace(private.strip_invisible(coalesce(p_note, '')), '\s+', ' ', 'g'));
        v_source text;
        v_res record;
begin
  if not coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'note_enabled'), true) then
    return jsonb_build_object('error', 'note_off');
  end if;
  if not public.rate_limit_hit(v_uid, 'interest_note', 20, 3600) then
    return jsonb_build_object('error', 'too_many_attempts');
  end if;
  if char_length(v_note) < 2 or char_length(v_note) > 150 then return jsonb_build_object('error', 'note_length'); end if;
  if private.contact_kind(v_note) is not null then return jsonb_build_object('error', 'note_contact'); end if;
  if private.text_flag(v_note, false) is not null then return jsonb_build_object('error', 'note_not_allowed'); end if;
  -- schon ein Match oder die andere Person hat schon Interesse gezeigt → normales Interesse genügt
  if exists (select 1 from public.matches m where m.user_a = least(v_uid, p_to) and m.user_b = greatest(v_uid, p_to))
     or exists (select 1 from public.likes l where l.from_id = p_to and l.to_id = v_uid and l.action = 'interest') then
    return jsonb_build_object('error', 'note_not_needed');
  end if;
  if exists (select 1 from private.interest_notes where from_id = v_uid and to_id = p_to) then
    return jsonb_build_object('error', 'note_already');
  end if;
  -- Fokus-Regel: schon alle Gespräche belegt → zuerst eines beenden (vor dem Abziehen des Guthabens)
  if private.focus_active_count(v_uid) >= private.cfg_int('max_active_conversations', 3) then
    return jsonb_build_object('error', 'focus_full');
  end if;
  -- Darf ich dieser Person überhaupt Interesse zeigen? (gleiche Regeln wie express_interest)
  if not (private.open_suggestion(v_uid, p_to) or private.gold_admirer(v_uid, p_to))
     or not private.visible_pair(v_uid, p_to)
     or (private.suggestion_locked(v_uid, p_to) and not private.gold_admirer(v_uid, p_to)) then
    return jsonb_build_object('error', 'not_available');
  end if;

  if private.gold_note_free(v_uid) then
    v_source := 'gold_week';
  else
    update private.note_credits set balance = balance - 1, updated_at = now()
     where user_id = v_uid and balance > 0;
    if not found then return jsonb_build_object('error', 'no_credits'); end if;
    v_source := 'credit';
  end if;

  insert into private.interest_notes (from_id, to_id, note, source) values (v_uid, p_to, v_note, v_source);
  select * into v_res from public.express_interest(p_to);
  return jsonb_build_object('ok', true, 'source', v_source, 'matched', v_res.matched);
end $$;

create or replace function private.inbox_count_for(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select sum(case when x.unread > 0 then x.unread when x.opened or x.ended or x.waiting then 0 else 1 end)::integer
      from (
        select (select count(*) from public.messages u
                 where u.match_id = m.id and u.sender_id <> p_uid
                   and u.created_at > coalesce(r.last_read_at, '-infinity')) as unread,
               r.match_id is not null as opened,
               m.status = 'ended' as ended,
               m.status = 'waiting' as waiting
          from public.matches m
          cross join lateral (select case when m.user_a = p_uid then m.user_b else m.user_a end as other) o
          join public.profiles c on c.id = o.other and c.account_status = 'active'
          left join public.chat_reads r on r.match_id = m.id and r.user_id = p_uid
         where p_uid in (m.user_a, m.user_b)
           and m.unmatched_at is null
           and (m.status <> 'ended'
                or (m.end_reason is not null
                    and m.ended_at > now() - make_interval(days => private.cfg_int('focus_ended_visible_days', 7))))
           and not exists (select 1 from public.blocks b
                            where (b.blocker_id = p_uid and b.blocked_id = o.other)
                               or (b.blocker_id = o.other and b.blocked_id = p_uid))
      ) x), 0) + private.unseen_notes_for(p_uid);
$$;
