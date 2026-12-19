-- Ramadan und Eid (von der Gründerin freigegeben)
--  * Zeiträume stehen in app_config «festive_periods» (Mondsichtung → ohne App-Update änderbar)
--  * App zeigt in «Entdecken» eine Karte (Ramadan / Eid) und auf der Gold-Seite «Gold zu Eid verschenken»
--  * Eid-Mitteilung am ersten Eid-Tag um 9 Uhr Ortszeit, ohne Namen, abschaltbar (profiles.eid_greeting)
--  * Testkonten: private.festive_overrides («heute ist Ramadan/Eid» zum Ausprobieren)

insert into public.app_config (key, value) values
  ('festive_periods', '[
     {"kind": "ramadan",  "from": "2027-02-08", "to": "2027-03-09"},
     {"kind": "eid_fitr", "from": "2027-03-10", "to": "2027-03-12"},
     {"kind": "eid_adha", "from": "2027-05-16", "to": "2027-05-18"}
   ]'::jsonb),
  ('eid_greeting_enabled', 'true'),
  ('eid_greeting_hour', '9')
on conflict (key) do nothing;

alter table public.profiles add column eid_greeting boolean not null default true;
grant update (eid_greeting) on public.profiles to authenticated;

-- Nur für Testkonten: Feiertag vorspielen
create table private.festive_overrides (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  kind    text not null check (kind in ('ramadan', 'eid_fitr', 'eid_adha')),
  first_day boolean not null default false,
  until   timestamptz not null
);
alter table private.festive_overrides enable row level security;
revoke all on private.festive_overrides from public, anon, authenticated;

-- Welcher Feiertag ist heute für diese Person? (Ortszeit) → Art und ob heute der erste Tag ist
create function private.festive_today(p_uid uuid) returns table (kind text, first_day boolean)
language sql stable security definer set search_path = '' as $$
  select * from (
    select o.kind, o.first_day
      from private.festive_overrides o
      join public.profiles p on p.id = o.user_id and p.is_tester
     where o.user_id = p_uid and o.until > now()
    union all
    select x->>'kind', (x->>'from')::date = private.local_day(p_uid)
      from jsonb_array_elements(coalesce((select value from public.app_config where key = 'festive_periods'), '[]'::jsonb)) x
     where private.local_day(p_uid) between (x->>'from')::date and (x->>'to')::date
       and x->>'kind' in ('ramadan', 'eid_fitr', 'eid_adha')
  ) f
  limit 1;
$$;
revoke all on function private.festive_today(uuid) from public, anon, authenticated;

-- App: Karte in «Entdecken» / Hinweis auf der Gold-Seite
create function public.get_festive() returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return null; end if;
  return (select f.kind from private.festive_today(v_uid) f);
end $$;
revoke all on function public.get_festive() from public, anon;
grant execute on function public.get_festive() to authenticated;

-- Benachrichtigung «Eid Mubarak»
alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily', 'note', 'resume', 'eid'));
alter table private.push_outbox drop constraint push_outbox_match_needed;
alter table private.push_outbox add constraint push_outbox_match_needed
  check (kind in ('daily', 'note', 'eid') or match_id is not null);

-- Für eine Person prüfen und ggf. senden (true = gesendet)
create function private.eid_greeting_for(p_uid uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
        f record;
begin
  select * into p from public.profiles where id = p_uid;
  if not found or p.account_status <> 'active' or p.deletion_requested_at is not null
     or not p.push_enabled or not p.eid_greeting then
    return false;
  end if;
  select * into f from private.festive_today(p_uid);
  if f.kind is null or f.kind not in ('eid_fitr', 'eid_adha') or not f.first_day then return false; end if;
  if not exists (select 1 from public.push_tokens where user_id = p_uid) then return false; end if;
  -- höchstens einmal pro Fest
  if exists (select 1 from private.push_outbox o
              where o.recipient_id = p_uid and o.kind = 'eid' and o.created_at > now() - interval '5 days') then
    return false;
  end if;
  insert into private.push_outbox (recipient_id, match_id, kind) values (p_uid, null, 'eid');
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_secret')),
    body    := jsonb_build_object('recipient', p_uid, 'match', null, 'kind', 'eid'),
    timeout_milliseconds := 5000
  );
  return true;
end $$;
revoke all on function private.eid_greeting_for(uuid) from public, anon, authenticated;

-- Stündlich: alle, bei denen es gerade 9 Uhr am ersten Eid-Tag ist
create function private.eid_greeting_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0;
        r record;
begin
  if not coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'eid_greeting_enabled'), true) then
    return 0;
  end if;
  -- schnell aussteigen, wenn weltweit gerade kein erster Eid-Tag sein kann (und kein Test läuft)
  if not exists (select 1 from jsonb_array_elements(coalesce((select value from public.app_config where key = 'festive_periods'), '[]'::jsonb)) x
                  where x->>'kind' in ('eid_fitr', 'eid_adha')
                    and (x->>'from')::date between (now() - interval '1 day')::date and (now() + interval '1 day')::date)
     and not exists (select 1 from private.festive_overrides where until > now() and first_day) then
    return 0;
  end if;
  for r in
    select p.id from public.profiles p
     where p.account_status = 'active' and p.push_enabled and p.eid_greeting
       and extract(hour from now() at time zone coalesce(p.timezone, 'Europe/Zurich')) = private.cfg_int('eid_greeting_hour', 9)
     limit 20000
  loop
    begin
      if private.eid_greeting_for(r.id) then n := n + 1; end if;
    exception when others then
      raise warning 'eid_greeting % failed: %', r.id, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function private.eid_greeting_tick() from public, anon, authenticated;
select cron.schedule('eid-greeting', '7 * * * *', 'select private.eid_greeting_tick()');
