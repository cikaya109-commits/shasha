-- =================================================================
-- Mahr nach dem Match zeigen – nur wenn die Frau es selbst einschaltet.
-- Standard: aus (bisherige Angaben bleiben privat, wie versprochen).
-- Sichtbar nur für das Gegenüber in einem aktiven Match (nicht wartend,
-- nicht beendet, nicht blockiert). Ausschalten wirkt sofort.
-- =================================================================

alter table public.private_details add column mahr_share boolean not null default false;
grant update (mahr_share) on public.private_details to authenticated;

create function public.get_match_mahr(p_match uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  v_other uuid;
begin
  select case when m.user_a = v_uid then m.user_b else m.user_a end into v_other
    from public.matches m
   where m.id = p_match and v_uid in (m.user_a, m.user_b)
     and m.status = 'active' and m.unmatched_at is null;
  if v_other is null
     or exists (select 1 from public.blocks b
                 where (b.blocker_id = v_uid and b.blocked_id = v_other)
                    or (b.blocker_id = v_other and b.blocked_id = v_uid)) then
    return null;
  end if;
  return (select d.mahr_note from public.private_details d
            join public.profiles p on p.id = d.user_id
           where d.user_id = v_other and d.mahr_share
             and p.gender = 'female' and p.account_status = 'active');
end $$;
revoke all on function public.get_match_mahr(uuid) from public, anon;
grant execute on function public.get_match_mahr(uuid) to authenticated;
