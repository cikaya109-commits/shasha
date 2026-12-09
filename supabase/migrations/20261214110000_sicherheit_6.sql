-- Etappe 6.6: Sicherheits-Check
-- 1) Testkäufe (Apple Sandbox / TestFlight, Google Testkäufe) geben nur Testkonten Gold.
-- 3) «Interesse an dir»: nur Interessen der letzten 90 Tage, Anzahl höchstens 100 (App zeigt «99+»).

alter table public.subscriptions add column sandbox boolean not null default false;
comment on column public.subscriptions.sandbox is 'Testkauf (Sandbox/TestFlight): zählt nur für Testkonten';

drop function public.apply_subscription(uuid, text, text, text, timestamptz, boolean);
create function public.apply_subscription(p_user uuid, p_product text, p_store text, p_status text,
                                          p_expires_at timestamptz, p_will_renew boolean,
                                          p_sandbox boolean default false)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare s public.subscriptions;
begin
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'unknown_user' using errcode = 'check_violation';
  end if;
  -- Testkauf von einem normalen Konto: kein Gold
  if coalesce(p_sandbox, false) and not (select is_tester from public.profiles where id = p_user) then
    perform public.clear_subscription(p_user);
    return false;
  end if;
  insert into public.subscriptions (user_id, product, store, status, expires_at, will_renew, sandbox, updated_at)
  values (p_user, p_product, p_store, p_status, p_expires_at, coalesce(p_will_renew, false), coalesce(p_sandbox, false), now())
  on conflict (user_id) do update
    set product = excluded.product, store = excluded.store, status = excluded.status,
        expires_at = excluded.expires_at, will_renew = excluded.will_renew,
        sandbox = excluded.sandbox, updated_at = now()
  returning * into s;
  update public.profiles set is_gold = private.sub_is_gold(s) where id = p_user and is_gold is distinct from private.sub_is_gold(s);
  return private.sub_is_gold(s);
end $$;

revoke all on function public.apply_subscription(uuid, text, text, text, timestamptz, boolean, boolean) from public, anon, authenticated;
grant execute on function public.apply_subscription(uuid, text, text, text, timestamptz, boolean, boolean) to service_role;

-- ---------------------------------------------------------------
-- 3) Interesse an dir: nur die letzten 90 Tage
-- ---------------------------------------------------------------
create or replace function private.open_admirer(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.likes l
     where l.from_id = p_c and l.to_id = p_v and l.action = 'interest'
       and l.created_at > now() - interval '90 days'
       and not exists (select 1 from public.likes mine
                        where mine.from_id = p_v and mine.to_id = p_c and mine.created_at >= l.created_at)
       and not exists (select 1 from public.matches m
                        where m.user_a = least(p_v, p_c) and m.user_b = greatest(p_v, p_c))
  );
$$;

create or replace function public.get_admirer_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  return (select count(*) from (
            select 1 from public.likes l
             where l.to_id = v_uid and l.action = 'interest'
               and l.created_at > now() - interval '90 days'
               and private.open_admirer(v_uid, l.from_id)
               and private.visible_pair(v_uid, l.from_id)
             order by l.created_at desc
             limit 100) x)::integer;
end $$;

create or replace function public.get_admirers()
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
