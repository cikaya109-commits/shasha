-- Zurückholen (von der Gründerin freigegeben, 19.12.2026)
-- Wer 14 Tage oder länger nicht in der App war, bekommt eine freundliche Mitteilung «Es gibt neue Vorschläge für dich».
-- * höchstens 1 pro 30 Tage, nach 90 Tagen ohne Besuch nicht mehr (also höchstens 3 Mal)
-- * nur um 19 Uhr Ortszeit (wie die tägliche Erinnerung), ohne Namen/Fotos
-- * nur wenn es wirklich offene Vorschläge gibt; nicht bei Pause, Sperre, Löschung, ohne Profil
-- * Schalter Profil → «Erinnerung nach längerer Pause» (profiles.comeback_reminder); Notschalter comeback_enabled

alter table public.profiles add column comeback_reminder boolean not null default true;
grant update (comeback_reminder) on public.profiles to authenticated;

insert into public.app_config (key, value) values
  ('comeback_enabled', 'true'), ('comeback_after_days', '14'), ('comeback_every_days', '30'), ('comeback_stop_days', '90')
on conflict (key) do nothing;

alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily', 'note', 'resume', 'eid', 'story', 'comeback'));
alter table private.push_outbox drop constraint push_outbox_match_needed;
alter table private.push_outbox add constraint push_outbox_match_needed
  check (kind in ('daily', 'note', 'eid', 'comeback') or match_id is not null);

create function private.comeback_for(p_uid uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
        v_last timestamptz;
        v_open integer;
begin
  select * into p from public.profiles where id = p_uid;
  if not found or p.account_status <> 'active' or p.is_paused or p.deletion_requested_at is not null
     or not p.push_enabled or not p.comeback_reminder or not public.profile_is_complete(p) then
    return false;
  end if;
  if not exists (select 1 from public.push_tokens where user_id = p_uid) then return false; end if;
  select at into v_last from private.app_last_open where user_id = p_uid;
  if v_last is null
     or v_last > now() - make_interval(days => private.cfg_int('comeback_after_days', 14))
     or v_last < now() - make_interval(days => private.cfg_int('comeback_stop_days', 90)) then
    return false;
  end if;
  -- höchstens eine pro 30 Tage (und keine seit dem letzten Besuch innerhalb dieser Zeit)
  if exists (select 1 from private.push_outbox o
              where o.recipient_id = p_uid and o.kind = 'comeback'
                and o.created_at > now() - make_interval(days => private.cfg_int('comeback_every_days', 30))) then
    return false;
  end if;
  -- nur mit echten offenen Vorschlägen
  perform private.fill_suggestions(p_uid, 'filter');
  select count(*) into v_open from public.daily_suggestions ds
   where ds.user_id = p_uid and ds.day = private.local_day(p_uid) and ds.stack = 'filter'
     and private.open_suggestion(p_uid, ds.suggested_id)
     and not private.suggestion_locked(p_uid, ds.suggested_id);
  if v_open = 0 then return false; end if;

  insert into private.push_outbox (recipient_id, match_id, kind) values (p_uid, null, 'comeback');
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_secret')),
    body    := jsonb_build_object('recipient', p_uid, 'match', null, 'kind', 'comeback'),
    timeout_milliseconds := 5000
  );
  return true;
end $$;
revoke all on function private.comeback_for(uuid) from public, anon, authenticated;

create function private.comeback_tick() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0;
        r record;
begin
  if not coalesce((select (value #>> '{}')::boolean from public.app_config where key = 'comeback_enabled'), true) then
    return 0;
  end if;
  for r in
    select p.id from public.profiles p
      join private.app_last_open l on l.user_id = p.id
     where p.account_status = 'active' and not p.is_paused and p.push_enabled and p.comeback_reminder
       and extract(hour from now() at time zone coalesce(p.timezone, 'Europe/Zurich')) = private.cfg_int('daily_reminder_hour', 19)
       and l.at <= now() - make_interval(days => private.cfg_int('comeback_after_days', 14))
       and l.at >= now() - make_interval(days => private.cfg_int('comeback_stop_days', 90))
     limit 5000
  loop
    begin
      if private.comeback_for(r.id) then n := n + 1; end if;
    exception when others then
      raise warning 'comeback % failed: %', r.id, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function private.comeback_tick() from public, anon, authenticated;
select cron.schedule('comeback', '11 * * * *', 'select private.comeback_tick()');
