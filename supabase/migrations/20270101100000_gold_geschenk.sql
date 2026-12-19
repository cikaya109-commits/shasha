-- Gold verschenken
-- * Jemand kauft im Store ein Gold-Geschenk (1 oder 3 Monate, kein Abo).
-- * Den Geschenk-Code erzeugt NUR der Server, wenn RevenueCat den Kauf bestätigt (Serverfunktion «revenuecat»).
-- * Jeder Code gilt einmal, 12 Monate lang. Einlösen: angemeldete Person, höchstens 10 Versuche pro Stunde.
-- * Testkäufe (Sandbox/TestFlight/Lizenztester) lassen sich nur von Testkonten einlösen.
-- * Gold aus Geschenken wird hinten angehängt (nach laufendem Geschenk bzw. laufendem Abo).
-- * Gold gilt, wenn das Abo gilt ODER Geschenk-Gold läuft.

-- ---------------------------------------------------------------
-- Tabellen (nur Server; die App sieht sie nur über Funktionen)
-- ---------------------------------------------------------------
create table private.gold_gifts (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  buyer_id        uuid references public.profiles (id) on delete set null,
  transaction_id  text not null unique check (char_length(transaction_id) between 1 and 200),
  product         text not null check (char_length(product) <= 100),
  months          integer not null check (months in (1, 3)),
  store           text not null check (store in ('app_store', 'play_store', 'test')),
  sandbox         boolean not null default false,
  created_at      timestamptz not null default now(),
  valid_until     timestamptz not null default now() + interval '12 months',
  redeemed_by     uuid references public.profiles (id) on delete set null,
  redeemed_at     timestamptz,
  voided_at       timestamptz
);
alter table private.gold_gifts enable row level security;
revoke all on private.gold_gifts from public, anon, authenticated;
create index gold_gifts_buyer on private.gold_gifts (buyer_id);
create index gold_gifts_redeemed_by on private.gold_gifts (redeemed_by);

-- Geschenk-Gold je Person: bis wann
create table private.gift_gold (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  until       timestamptz not null,
  updated_at  timestamptz not null default now()
);
alter table private.gift_gold enable row level security;
revoke all on private.gift_gold from public, anon, authenticated;

-- Welche Store-Produkte sind Geschenke, und wie viele Monate?
create function private.gift_months(p_product text) returns integer
language sql immutable set search_path = '' as $$
  select case p_product
           when 'ch.unickat.shayra.gift.1m' then 1
           when 'ch.unickat.shayra.gift.3m' then 3
         end
$$;
revoke all on function private.gift_months(text) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Gold neu berechnen: Abo gilt ODER Geschenk läuft
-- ---------------------------------------------------------------
create function private.gold_now(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.sub_is_gold(s) from public.subscriptions s where s.user_id = p_user), false)
      or coalesce((select g.until > now() from private.gift_gold g where g.user_id = p_user), false)
$$;
revoke all on function private.gold_now(uuid) from public, anon, authenticated;

create function private.refresh_gold(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v boolean := private.gold_now(p_user);
begin
  update public.profiles set is_gold = v where id = p_user and is_gold is distinct from v;
  return v;
end $$;
revoke all on function private.refresh_gold(uuid) from public, anon, authenticated;

create or replace function public.apply_subscription(p_user uuid, p_product text, p_store text, p_status text,
                                                     p_expires_at timestamptz, p_will_renew boolean,
                                                     p_sandbox boolean default false)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'unknown_user' using errcode = 'check_violation';
  end if;
  -- Testkauf von einem normalen Konto: kein Gold aus dem Abo
  if coalesce(p_sandbox, false) and not (select is_tester from public.profiles where id = p_user) then
    perform public.clear_subscription(p_user);
    return private.gold_now(p_user);
  end if;
  insert into public.subscriptions (user_id, product, store, status, expires_at, will_renew, sandbox, updated_at)
  values (p_user, p_product, p_store, p_status, p_expires_at, coalesce(p_will_renew, false), coalesce(p_sandbox, false), now())
  on conflict (user_id) do update
    set product = excluded.product, store = excluded.store, status = excluded.status,
        expires_at = excluded.expires_at, will_renew = excluded.will_renew,
        sandbox = excluded.sandbox, updated_at = now();
  return private.refresh_gold(p_user);
end $$;

create or replace function public.clear_subscription(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.subscriptions set status = 'expired', will_renew = false, updated_at = now() where user_id = p_user;
  perform private.refresh_gold(p_user);
end $$;

-- Stündlich: abgelaufenes Gold beenden (Abo oder Geschenk)
create or replace function private.gold_expire_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with gone as (
    update public.profiles p set is_gold = false
     where p.is_gold and not private.gold_now(p.id)
    returning p.id)
  select count(*) into n from gone;
  return n;
end $$;

-- Eigener Stand: gold_status 'gift', wenn nur ein Geschenk läuft; gold_until = was länger gilt
create or replace function public.get_plan()
returns table (is_gold boolean, gold_until timestamptz, gold_status text, will_renew boolean, store text,
               is_ghost boolean, ghost_allowed boolean, ghost_free boolean, market text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  return query
    select p.is_gold,
           case when sub_ok then greatest(s.expires_at, case when gift_ok then g.until end) else case when gift_ok then g.until else s.expires_at end end,
           case when sub_ok then s.status when gift_ok then 'gift' else s.status end,
           sub_ok and coalesce(s.will_renew, false),
           case when sub_ok then s.store else null end,
           p.is_ghost, private.ghost_allowed(v_uid),
           p.gender = 'female' and p.market in ('CH', 'GCC'),
           p.market
      from public.profiles p
      left join public.subscriptions s on s.user_id = p.id
      left join private.gift_gold g on g.user_id = p.id
      cross join lateral (select coalesce(private.sub_is_gold(s), false) and s.user_id is not null as sub_ok,
                                 coalesce(g.until > now(), false) as gift_ok) f
     where p.id = v_uid;
end $$;

-- ---------------------------------------------------------------
-- Geschenk anlegen (nur Serverfunktion «revenuecat», nach bestätigtem Kauf). Gleicher Kauf → gleicher Code.
-- ---------------------------------------------------------------
create function private.new_gift_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- ohne 0/O, 1/I
  b bytea := extensions.gen_random_bytes(12);
  out text := '';
begin
  for i in 0..11 loop
    out := out || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    if i in (3, 7) then out := out || '-'; end if;
  end loop;
  return out;
end $$;
revoke all on function private.new_gift_code() from public, anon, authenticated;

create function public.record_gift_purchase(p_buyer uuid, p_transaction text, p_product text, p_store text,
                                            p_sandbox boolean default false, p_purchased_at timestamptz default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_months integer := private.gift_months(p_product);
        v_code text;
begin
  if v_months is null then
    raise exception 'not_a_gift' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.profiles where id = p_buyer) then
    raise exception 'unknown_user' using errcode = 'check_violation';
  end if;
  select code into v_code from private.gold_gifts where transaction_id = p_transaction;
  if found then return v_code; end if;
  for attempt in 1..5 loop
    begin
      insert into private.gold_gifts (code, buyer_id, transaction_id, product, months, store, sandbox, created_at, valid_until)
      values (private.new_gift_code(), p_buyer, p_transaction, p_product, v_months,
              case when p_store in ('app_store', 'play_store') then p_store else 'test' end,
              coalesce(p_sandbox, false),
              coalesce(least(p_purchased_at, now()), now()),
              coalesce(least(p_purchased_at, now()), now()) + interval '12 months')
      returning code into v_code;
      return v_code;
    exception when unique_violation then
      -- gleicher Kauf gleichzeitig angelegt → diesen Code nehmen; sonst neuer Code
      select code into v_code from private.gold_gifts where transaction_id = p_transaction;
      if found then return v_code; end if;
    end;
  end loop;
  raise exception 'code_failed';
end $$;
revoke all on function public.record_gift_purchase(uuid, text, text, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.record_gift_purchase(uuid, text, text, text, boolean, timestamptz) to service_role;

-- ---------------------------------------------------------------
-- App: eigene gekaufte Geschenke (mit Code, damit man ihn nochmals teilen kann)
-- ---------------------------------------------------------------
create function public.get_my_gifts()
returns table (code text, months integer, created_at timestamptz, valid_until timestamptz, redeemed boolean, voided boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  return query
    select g.code, g.months, g.created_at, g.valid_until, g.redeemed_at is not null, g.voided_at is not null
      from private.gold_gifts g
     where g.buyer_id = v_uid
     order by g.created_at desc
     limit 50;
end $$;
revoke all on function public.get_my_gifts() from public, anon;
grant execute on function public.get_my_gifts() to authenticated;

-- ---------------------------------------------------------------
-- App: Code einlösen → {"until": neues Ende} oder {"error": gift_invalid | gift_used | gift_expired | gift_test_only}
-- Falsche Codes sind KEIN Datenbankfehler: sonst würde der Versuchszähler mit zurückgesetzt (Erraten!).
-- ---------------------------------------------------------------
create function public.redeem_gift(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
        p public.profiles;
        g private.gold_gifts;
        v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
        v_start timestamptz;
        v_until timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.profiles where id = v_uid;
  if not found then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;
  if p.account_status <> 'active' then
    raise exception 'account_banned' using errcode = 'insufficient_privilege';
  end if;
  -- Erraten verhindern: höchstens 10 Versuche pro Stunde
  if not public.rate_limit_hit(v_uid, 'gift_redeem', 10, 3600) then
    raise exception 'too_many_attempts' using errcode = 'check_violation';
  end if;
  if char_length(v_code) <> 12 then
    return jsonb_build_object('error', 'gift_invalid');
  end if;
  v_code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4);

  select * into g from private.gold_gifts where code = v_code for update;
  if not found or g.voided_at is not null then
    return jsonb_build_object('error', 'gift_invalid');
  end if;
  if g.redeemed_at is not null then
    return jsonb_build_object('error', 'gift_used');
  end if;
  if g.valid_until < now() then
    return jsonb_build_object('error', 'gift_expired');
  end if;
  if g.sandbox and not p.is_tester then
    return jsonb_build_object('error', 'gift_test_only');
  end if;

  -- hinten anhängen: nach laufendem Geschenk und nach laufendem Abo
  select greatest(now(),
                  coalesce((select until from private.gift_gold where user_id = v_uid), now()),
                  coalesce((select s.expires_at from public.subscriptions s where s.user_id = v_uid and private.sub_is_gold(s)), now()))
    into v_start;
  v_until := v_start + make_interval(months => g.months);

  update private.gold_gifts set redeemed_by = v_uid, redeemed_at = now() where id = g.id;
  insert into private.gift_gold (user_id, until, updated_at) values (v_uid, v_until, now())
  on conflict (user_id) do update set until = excluded.until, updated_at = now();
  perform private.refresh_gold(v_uid);
  return jsonb_build_object('until', v_until);
end $$;
revoke all on function public.redeem_gift(text) from public, anon;
grant execute on function public.redeem_gift(text) to authenticated;

-- ---------------------------------------------------------------
-- Rückerstattung (Serverfunktion «revenuecat»): noch nicht eingelöstes Geschenk ungültig machen.
-- Schon eingelöst → bleibt (Apple/Google erstatten nur an die kaufende Person).
-- ---------------------------------------------------------------
create function public.void_gift(p_transaction text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update private.gold_gifts set voided_at = now()
   where transaction_id = p_transaction and redeemed_at is null and voided_at is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.void_gift(text) from public, anon, authenticated;
grant execute on function public.void_gift(text) to service_role;
