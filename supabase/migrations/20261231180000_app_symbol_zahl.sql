-- Rote Zahl auf dem App-Symbol: dieselbe Zahl wie im Tab «Matches» (ungelesene Nachrichten + neue Matches).
-- Die Zählung wandert in eine private Funktion, damit auch die Serverfunktion «push» sie für die
-- empfangende Person berechnen kann (nur mit dem Server-Schlüssel).

create function private.inbox_count_for(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select sum(case when x.unread > 0 then x.unread when x.opened or x.ended then 0 else 1 end)::integer
      from (
        select (select count(*) from public.messages u
                 where u.match_id = m.id and u.sender_id <> p_uid
                   and u.created_at > coalesce(r.last_read_at, '-infinity')) as unread,
               r.match_id is not null as opened,
               m.status = 'ended' as ended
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
      ) x), 0);
$$;
revoke all on function private.inbox_count_for(uuid) from public, anon, authenticated;

create or replace function public.get_inbox_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  return private.inbox_count_for(private.require_active_user());
end $$;

-- Nur für die Serverfunktion «push»
create function public.push_badge(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select least(private.inbox_count_for(p_user), 999);
$$;
revoke all on function public.push_badge(uuid) from public, anon, authenticated;
grant execute on function public.push_badge(uuid) to service_role;
