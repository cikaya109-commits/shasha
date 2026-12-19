-- Interesse mit Nachricht
-- * Beim Interesse zeigen einen kurzen Satz mitschicken (höchstens 150 Zeichen), nur an Personen ohne Match.
-- * Ohne Gold: Guthaben kaufen (1 = ch.unickat.shayra.note.1, 3 = ch.unickat.shayra.note.3; Einmalkäufe über RevenueCat).
-- * Gold: 1 pro 7 Tage inklusive, danach Guthaben.
-- * Die Empfängerin sieht Person + Satz auch ohne Gold und kann antworten (Interesse oder überspringen).
-- * Satz wird geprüft wie Profiltexte: keine Kontaktdaten, keine Geldforderungen, keine Beleidigungen.
-- * Höchstens eine Nachricht pro Person (für immer); Guthaben wird nur bei Erfolg abgezogen.

create table private.note_credits (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  balance    integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table private.note_purchases (
  transaction_id text primary key,
  user_id        uuid references public.profiles (id) on delete set null,
  product        text not null,
  amount         integer not null check (amount in (1, 3)),
  store          text not null check (store in ('app_store', 'play_store', 'test')),
  sandbox        boolean not null default false,
  credited       boolean not null default false,   -- Testkäufe zählen nur für Testkonten
  created_at     timestamptz not null default now(),
  voided_at      timestamptz
);

create table private.interest_notes (
  from_id    uuid not null references public.profiles (id) on delete cascade,
  to_id      uuid not null references public.profiles (id) on delete cascade,
  note       text not null check (char_length(note) between 2 and 150),
  source     text not null check (source in ('gold_week', 'credit')),
  created_at timestamptz not null default now(),
  hidden_at  timestamptz,                           -- von der Verwaltung ausgeblendet
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index interest_notes_to on private.interest_notes (to_id, created_at desc);

alter table private.note_credits enable row level security;
alter table private.note_purchases enable row level security;
alter table private.interest_notes enable row level security;
revoke all on private.note_credits, private.note_purchases, private.interest_notes from public, anon, authenticated;

insert into public.app_config (key, value) values
  ('note_enabled', 'true'), ('note_gold_per_week', '1')
on conflict (key) do nothing;

create function private.note_amount(p_product text) returns integer
language sql immutable set search_path = '' as $$
  select case p_product when 'ch.unickat.shayra.note.1' then 1 when 'ch.unickat.shayra.note.3' then 3 end
$$;
revoke all on function private.note_amount(text) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Antworten auf Interesse: mit Gold (wie bisher) ODER wenn die Person eine Nachricht geschickt hat
-- (gilt für Interesse/Überspringen und Fotos dieser Person)
-- ---------------------------------------------------------------
create or replace function private.gold_admirer(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (coalesce((select p.is_gold from public.profiles p where p.id = p_v), false)
          or exists (select 1 from private.interest_notes n
                      where n.from_id = p_c and n.to_id = p_v and n.hidden_at is null))
     and private.open_admirer(p_v, p_c);
$$;

-- ---------------------------------------------------------------
-- Server (RevenueCat): Kauf gutschreiben / zurückerstatten
-- ---------------------------------------------------------------
create function public.record_note_purchase(p_user uuid, p_transaction text, p_product text, p_store text,
                                            p_sandbox boolean default false, p_purchased_at timestamptz default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_amount integer := private.note_amount(p_product);
        v_credit boolean;
begin
  if v_amount is null then raise exception 'not_a_note' using errcode = 'check_violation'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'unknown_user' using errcode = 'check_violation';
  end if;
  v_credit := not coalesce(p_sandbox, false)
              or coalesce((select is_tester from public.profiles where id = p_user), false);
  insert into private.note_purchases (transaction_id, user_id, product, amount, store, sandbox, credited, created_at)
  values (p_transaction, p_user, p_product, v_amount,
          case when p_store in ('app_store', 'play_store') then p_store else 'test' end,
          coalesce(p_sandbox, false), v_credit, coalesce(least(p_purchased_at, now()), now()))
  on conflict (transaction_id) do nothing;
  if not found then return 0; end if;            -- gleicher Kauf schon gutgeschrieben
  if v_credit then
    insert into private.note_credits (user_id, balance) values (p_user, v_amount)
    on conflict (user_id) do update set balance = private.note_credits.balance + v_amount, updated_at = now();
    return v_amount;
  end if;
  return 0;
end $$;
revoke all on function public.record_note_purchase(uuid, text, text, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.record_note_purchase(uuid, text, text, text, boolean, timestamptz) to service_role;

create function public.void_note_purchase(p_transaction text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r private.note_purchases;
begin
  update private.note_purchases set voided_at = now()
   where transaction_id = p_transaction and voided_at is null
  returning * into r;
  if not found then return false; end if;
  if r.credited and r.user_id is not null then
    update private.note_credits set balance = greatest(0, balance - r.amount), updated_at = now() where user_id = r.user_id;
  end if;
  return true;
end $$;
revoke all on function public.void_note_purchase(text) from public, anon, authenticated;
grant execute on function public.void_note_purchase(text) to service_role;

-- ---------------------------------------------------------------
-- App: Stand (Guthaben, Gold-Nachricht frei?)
-- ---------------------------------------------------------------
create function private.gold_note_free(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_gold from public.profiles p where p.id = p_uid), false)
     and (select count(*) from private.interest_notes n
           where n.from_id = p_uid and n.source = 'gold_week' and n.created_at > now() - interval '7 days')
         < private.cfg_int('note_gold_per_week', 1);
$$;
revoke all on function private.gold_note_free(uuid) from public, anon, authenticated;

create function public.get_note_status()
returns table (enabled boolean, credits integer, gold_free boolean, next_free_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  return query select
    coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'note_enabled'), true),
    coalesce((select c.balance from private.note_credits c where c.user_id = v_uid), 0),
    private.gold_note_free(v_uid),
    case when coalesce((select p.is_gold from public.profiles p where p.id = v_uid), false) and not private.gold_note_free(v_uid)
         then (select min(n.created_at) + interval '7 days' from private.interest_notes n
                where n.from_id = v_uid and n.source = 'gold_week' and n.created_at > now() - interval '7 days') end;
end $$;
revoke all on function public.get_note_status() from public, anon;
grant execute on function public.get_note_status() to authenticated;

-- ---------------------------------------------------------------
-- App: Interesse mit Nachricht senden. Fehler als Antwort (Guthaben bleibt bei Fehlern unangetastet).
-- ---------------------------------------------------------------
create function public.express_interest_with_note(p_to uuid, p_note text) returns jsonb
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
revoke all on function public.express_interest_with_note(uuid, text) from public, anon;
grant execute on function public.express_interest_with_note(uuid, text) to authenticated;

-- ---------------------------------------------------------------
-- App: Interesse mit Nachricht, die ich bekommen habe (auch ohne Gold)
-- ---------------------------------------------------------------
create function public.get_interest_notes()
returns table (
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean, is_gold boolean,
  percent integer, topics text[], liked_at timestamptz, note text
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  return query
    select k.*, a.created_at, a.note
      from (select n.from_id, n.note, n.created_at from private.interest_notes n
             where n.to_id = v_uid and n.hidden_at is null
               and n.created_at > now() - interval '90 days'
               and private.open_admirer(v_uid, n.from_id)
               and private.visible_pair(v_uid, n.from_id)
             order by n.created_at desc
             limit 50) a
      join lateral private.cards(v_uid, array[a.from_id]) k on true
     order by a.created_at desc;
end $$;
revoke all on function public.get_interest_notes() from public, anon;
grant execute on function public.get_interest_notes() to authenticated;

-- Verwaltung: Nachricht ausblenden (z. B. nach Meldung)
create function public.admin_hide_interest_note(p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  update private.interest_notes set hidden_at = now() where from_id = p_from and to_id = p_to;
end $$;
revoke all on function public.admin_hide_interest_note(uuid, uuid) from public, anon;
grant execute on function public.admin_hide_interest_note(uuid, uuid) to authenticated;

-- Verwaltung: bei einer Meldung auch die Nachricht zeigen, die die gemeldete Person der meldenden geschickt hat
create or replace function public.admin_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(x order by x.urgent desc, x.cnt desc, x.created_at)
      from (select r.id, r.reason, r.note, r.blocked, r.match_id, r.created_at,
                   (r.reason in ('underage', 'money'))::int as urgent,
                   (select count(*) from public.reports r2 where r2.reported_id = r.reported_id and r2.status = 'open') as cnt,
                   private.admin_person(r.reported_id) as reported,
                   jsonb_build_object('id', rp.id, 'first_name', rp.first_name) as reporter,
                   (select jsonb_build_object('text', n.note, 'hidden', n.hidden_at is not null, 'at', n.created_at)
                      from private.interest_notes n where n.from_id = r.reported_id and n.to_id = r.reporter_id) as interest_note
              from public.reports r
              join public.profiles rp on rp.id = r.reporter_id
             where r.status = 'open'
             limit 200) x), '[]'::jsonb);
end $$;
