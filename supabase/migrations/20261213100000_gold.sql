-- Etappe 6.1: Gold und Ghost in der Datenbank
-- * Markt aus der Vorwahl der bestätigten Handynummer (Entscheid 6: nicht frei wählbar, schwer zu fälschen)
-- * subscriptions: Abo-Stand, geschrieben nur vom Server (RevenueCat-Funktion)
-- * is_gold setzt nur der Server; läuft Gold ab, wird Ghost ausgeschaltet, wenn er nicht mehr erlaubt ist
-- * Ghost: Gold, oder Frauen im Markt Schweiz/GCC

-- ---------------------------------------------------------------
-- Markt
-- ---------------------------------------------------------------
create function private.market_of_phone(p_phone text) returns text
language sql immutable set search_path = '' as $$
  with d as (select regexp_replace(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '^00', '') as n)
  select case
    when n = '' then null
    when n like '41%' then 'CH'
    when n ~ '^(971|966|974|965|973|968)' then 'GCC'
    when n like '44%' then 'UK'
    when n ~ '^(30|31|32|33|34|351|352|353|356|357|358|359|36|370|371|372|385|386|39|40|420|421|43|45|46|48|49)' then 'EU'
    when n like '1%' then 'NA'
    when n like '90%' then 'TR'
    when n ~ '^(60|62|63|65|66|84|673)' then 'SEA'
    else 'OTHER'
  end from d
$$;

create function private.set_market() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.market := private.market_of_phone((select u.phone from auth.users u where u.id = new.id));
  return new;
end $$;
revoke all on function private.set_market() from public, anon, authenticated;

create trigger profiles_market before insert on public.profiles
  for each row execute function private.set_market();

update public.profiles p set market = private.market_of_phone(u.phone)
  from auth.users u where u.id = p.id;

-- ---------------------------------------------------------------
-- Abos
-- ---------------------------------------------------------------
create table public.subscriptions (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  product     text not null check (char_length(product) <= 100),
  store       text not null check (store in ('app_store', 'play_store', 'test')),
  status      text not null check (status in ('trial', 'active', 'grace', 'cancelled', 'expired')),
  expires_at  timestamptz,
  will_renew  boolean not null default false,
  updated_at  timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
create policy "eigenes Abo lesen" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));

-- Gilt das Abo gerade? (bezahlt, Testphase oder Kulanzzeit bei Zahlungsproblem; nicht abgelaufen)
create function private.sub_is_gold(s public.subscriptions) returns boolean
language sql stable set search_path = '' as $$
  select s.status in ('trial', 'active', 'grace', 'cancelled')
     and (s.expires_at is null or s.expires_at > now())
$$;

-- Darf diese Person Ghost nutzen?
create function private.ghost_allowed(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_gold or (p.gender = 'female' and p.market in ('CH', 'GCC'))
                     from public.profiles p where p.id = p_uid), false)
$$;
revoke all on function private.ghost_allowed(uuid) from public, anon, authenticated;

-- Gold weg und Ghost nicht mehr erlaubt → Ghost aus
create function private.ghost_after_gold() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.is_gold and not new.is_gold and new.is_ghost
     and not (new.gender = 'female' and new.market in ('CH', 'GCC')) then
    new.is_ghost := false;
  end if;
  return new;
end $$;
revoke all on function private.ghost_after_gold() from public, anon, authenticated;

create trigger profiles_ghost_after_gold before update of is_gold on public.profiles
  for each row execute function private.ghost_after_gold();

-- Abo-Stand speichern (nur die Serverfunktion «revenuecat»). Gibt is_gold zurück.
create function public.apply_subscription(p_user uuid, p_product text, p_store text, p_status text,
                                          p_expires_at timestamptz, p_will_renew boolean)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare s public.subscriptions;
begin
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'unknown_user' using errcode = 'check_violation';
  end if;
  insert into public.subscriptions (user_id, product, store, status, expires_at, will_renew, updated_at)
  values (p_user, p_product, p_store, p_status, p_expires_at, coalesce(p_will_renew, false), now())
  on conflict (user_id) do update
    set product = excluded.product, store = excluded.store, status = excluded.status,
        expires_at = excluded.expires_at, will_renew = excluded.will_renew, updated_at = now()
  returning * into s;
  update public.profiles set is_gold = private.sub_is_gold(s) where id = p_user and is_gold is distinct from private.sub_is_gold(s);
  return private.sub_is_gold(s);
end $$;

-- Kein Abo (mehr) bei RevenueCat
create function public.clear_subscription(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.subscriptions set status = 'expired', will_renew = false, updated_at = now() where user_id = p_user;
  update public.profiles set is_gold = false where id = p_user and is_gold;
end $$;

revoke all on function public.apply_subscription(uuid, text, text, text, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.clear_subscription(uuid) from public, anon, authenticated;
grant execute on function public.apply_subscription(uuid, text, text, text, timestamptz, boolean) to service_role;
grant execute on function public.clear_subscription(uuid) to service_role;

-- Stündlich: abgelaufene Abos beenden (falls eine Meldung von RevenueCat ausbleibt)
create function private.gold_expire_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with gone as (
    update public.profiles p set is_gold = false
      from public.subscriptions s
     where s.user_id = p.id and p.is_gold and not private.sub_is_gold(s)
    returning p.id)
  select count(*) into n from gone;
  return n;
end $$;
revoke all on function private.gold_expire_tick() from public, anon, authenticated;

select cron.schedule('gold-expire', '29 * * * *', 'select private.gold_expire_tick()');

-- ---------------------------------------------------------------
-- App: eigener Stand und Ghost schalten
-- ---------------------------------------------------------------
create function public.get_plan()
returns table (is_gold boolean, gold_until timestamptz, gold_status text, will_renew boolean, store text,
               is_ghost boolean, ghost_allowed boolean, ghost_free boolean, market text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  return query
    select p.is_gold, s.expires_at, s.status, coalesce(s.will_renew, false), s.store,
           p.is_ghost, private.ghost_allowed(v_uid),
           p.gender = 'female' and p.market in ('CH', 'GCC'),
           p.market
      from public.profiles p
      left join public.subscriptions s on s.user_id = p.id
     where p.id = v_uid;
end $$;

create function public.set_ghost(p_on boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if coalesce(p_on, false) and not private.ghost_allowed(v_uid) then
    raise exception 'ghost_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set is_ghost = coalesce(p_on, false) where id = v_uid;
  return coalesce(p_on, false);
end $$;

revoke all on function public.get_plan() from public, anon;
revoke all on function public.set_ghost(boolean) from public, anon;
grant execute on function public.get_plan() to authenticated;
grant execute on function public.set_ghost(boolean) to authenticated;
