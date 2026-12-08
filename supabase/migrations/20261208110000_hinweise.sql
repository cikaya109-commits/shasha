-- Etappe 4.4: Zahl am Tab «Matches» und Echtzeit für neue Matches
-- Zahl = ungelesene Nachrichten + neue Matches, deren Chat noch nie geöffnet wurde.
-- Ein Chat mit ungelesenen Nachrichten zählt mit der Anzahl Nachrichten, sonst 1 wenn noch nie geöffnet.

create function public.get_inbox_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  return coalesce((
    select sum(case when x.unread > 0 then x.unread when x.opened then 0 else 1 end)::integer
      from (
        select (select count(*) from public.messages u
                 where u.match_id = m.id and u.sender_id <> v_uid
                   and u.created_at > coalesce(r.last_read_at, '-infinity')) as unread,
               r.match_id is not null as opened
          from public.matches m
          cross join lateral (select case when m.user_a = v_uid then m.user_b else m.user_a end as other) o
          join public.profiles c on c.id = o.other and c.account_status = 'active'
          left join public.chat_reads r on r.match_id = m.id and r.user_id = v_uid
         where v_uid in (m.user_a, m.user_b)
           and m.status <> 'ended' and m.unmatched_at is null
           and not exists (select 1 from public.blocks b
                            where (b.blocker_id = v_uid and b.blocked_id = o.other)
                               or (b.blocker_id = o.other and b.blocked_id = v_uid))
      ) x), 0);
end $$;

revoke all on function public.get_inbox_count() from public, anon;
grant execute on function public.get_inbox_count() to authenticated;

-- Neue Matches in Echtzeit (Leseregel «eigene Matches lesen» gilt auch hier)
alter publication supabase_realtime add table public.matches;
