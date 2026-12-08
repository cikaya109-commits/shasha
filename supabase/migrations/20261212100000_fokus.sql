-- Etappe 5b.5: Fokus-Regel
-- Höchstens N aktive Gespräche (app_config max_active_conversations, Standard 3).
-- Ein neuer Match wartet, solange einer von beiden schon N aktive Gespräche hat.
-- Wird ein Platz frei, rückt der älteste wartende Match nach (wenn bei beiden Platz ist).
-- «Freundlich beenden» schreibt eine Abschiedsnachricht; 14 Tage Stille beenden das Gespräch
-- (3 Tage vorher Erinnerung). Beendete Gespräche bleiben 7 Tage zum Lesen sichtbar.

insert into public.app_config (key, value) values
  ('focus_quiet_days', '14'),
  ('focus_reminder_days', '3'),
  ('focus_ended_visible_days', '7')
on conflict (key) do nothing;

create function private.cfg_int(p_key text, p_default integer) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::integer from public.app_config where key = p_key), p_default)
$$;
revoke all on function private.cfg_int(text, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- matches: wann aktiv, wie beendet, Erinnerung
-- ---------------------------------------------------------------
alter table public.matches
  add column active_since timestamptz,
  add column ended_at     timestamptz,
  add column ended_by     uuid references public.profiles (id) on delete set null,
  add column end_reason   text check (end_reason in ('friendly', 'silence')),
  add column reminded_at  timestamptz;

update public.matches set active_since = created_at where status = 'active';
update public.matches set ended_at = coalesce(unmatched_at, created_at) where status = 'ended';
create index matches_waiting_idx on public.matches (created_at) where status = 'waiting';

-- Aktive Gespräche einer Person (Gegenüber mit gesperrtem/pausiertem Konto zählt nicht)
create function private.focus_active_count(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer
    from public.matches m
    join public.profiles o on o.id = case when m.user_a = p_uid then m.user_b else m.user_a end
   where p_uid in (m.user_a, m.user_b)
     and m.status = 'active' and m.unmatched_at is null
     and o.account_status = 'active'
$$;
revoke all on function private.focus_active_count(uuid) from public, anon, authenticated;

-- Neuer Match: aktiv oder wartend? (eine gemeinsame Sperre verhindert, dass gleichzeitige Matches die Grenze überschreiten)
create function private.focus_on_new_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer := private.cfg_int('max_active_conversations', 3);
begin
  if new.status = 'active' then
    perform pg_advisory_xact_lock(hashtext('focus'));
    if private.focus_active_count(new.user_a) >= v_max or private.focus_active_count(new.user_b) >= v_max then
      new.status := 'waiting';
    else
      new.active_since := coalesce(new.active_since, now());
    end if;
  end if;
  return new;
end $$;

create trigger matches_focus before insert on public.matches
  for each row execute function private.focus_on_new_match();

-- ---------------------------------------------------------------
-- Lesen: aktive Gespräche und freundlich/still beendete (7 Tage)
-- ---------------------------------------------------------------
create function private.chat_reader(p_match uuid, p_uid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when m.user_a = p_uid then m.user_b else m.user_a end
    from public.matches m
    join public.profiles me    on me.id = p_uid and me.account_status = 'active'
    join public.profiles other on other.id = case when m.user_a = p_uid then m.user_b else m.user_a end
                              and other.account_status = 'active'
   where m.id = p_match
     and p_uid in (m.user_a, m.user_b)
     and m.unmatched_at is null
     and (m.status = 'active'
          or (m.status = 'ended' and m.end_reason is not null
              and m.ended_at > now() - make_interval(days => private.cfg_int('focus_ended_visible_days', 7))))
     and not exists (select 1 from public.blocks b
                      where (b.blocker_id = m.user_a and b.blocked_id = m.user_b)
                         or (b.blocker_id = m.user_b and b.blocked_id = m.user_a))
$$;
revoke all on function private.chat_reader(uuid, uuid) from public, anon;
grant execute on function private.chat_reader(uuid, uuid) to authenticated;

drop policy "Nachrichten im eigenen aktiven Match lesen" on public.messages;
create policy "Nachrichten im eigenen Match lesen" on public.messages
  for select to authenticated
  using (private.chat_reader(match_id, (select auth.uid())) is not null);

create or replace function private.voice_read_ok(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and private.voice_match(p_name) is not null
     and private.chat_reader(private.voice_match(p_name), auth.uid()) is not null
     and exists (select 1 from public.messages m
                  where m.match_id = private.voice_match(p_name) and m.audio_path = p_name and m.type = 'voice')
$$;

create or replace function public.voice_access(p_viewer uuid, p_paths text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct m.audio_path
    from unnest(coalesce(p_paths, '{}')) as p(path)
    join public.messages m on m.audio_path = p.path and m.type = 'voice'
   where p_viewer is not null
     and private.chat_reader(m.match_id, p_viewer) is not null
$$;

create or replace function public.mark_chat_read(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if private.chat_reader(p_match, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  insert into public.chat_reads (match_id, user_id, last_read_at) values (p_match, v_uid, clock_timestamp())
  on conflict (match_id, user_id) do update set last_read_at = excluded.last_read_at;
end $$;

create or replace function public.get_partner_read(p_match uuid) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  v_other uuid := private.chat_reader(p_match, v_uid);
begin
  if v_other is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if not (select read_receipts from public.profiles where id = v_uid)
     or not (select read_receipts from public.profiles where id = v_other) then
    return null;
  end if;
  return (select last_read_at from public.chat_reads where match_id = p_match and user_id = v_other);
end $$;

-- ---------------------------------------------------------------
-- Abschiedsnachricht: eigene Art von Nachricht ohne Text.
-- Die App zeigt den Standardtext in der Sprache der lesenden Person.
-- ---------------------------------------------------------------
alter table public.messages add column farewell boolean not null default false;
alter table public.messages drop constraint messages_check;
alter table public.messages add constraint messages_check check (
  (not farewell and type = 'text' and audio_path is null and duration_s is null and (
     (hidden_kind is null and body is not null and char_length(body) between 1 and 500)
  or (hidden_kind is not null and body is null)))
  or
  (not farewell and type = 'voice' and body is null and hidden_kind is null and audio_path is not null and duration_s between 1 and 60)
  or
  (farewell and type = 'text' and body is null and hidden_kind is null and audio_path is null and duration_s is null)
);

-- ---------------------------------------------------------------
-- Benachrichtigungen: neue Arten
--   open     = wartendes Gespräch ist jetzt offen
--   reminder = Gespräch endet bald (Stille)
--   ended    = Gegenüber hat freundlich beendet
--   silence  = nach Stille beendet
-- ---------------------------------------------------------------
alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence'));

create function private.push_allowed(p_match uuid, p_recipient uuid, p_sender uuid, p_kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.matches m
      join public.profiles a on a.id = m.user_a and a.account_status = 'active'
      join public.profiles b on b.id = m.user_b and b.account_status = 'active'
     where m.id = p_match
       and p_recipient in (m.user_a, m.user_b) and p_sender in (m.user_a, m.user_b) and p_recipient <> p_sender
       and m.unmatched_at is null
       and not exists (select 1 from public.blocks x
                        where (x.blocker_id = m.user_a and x.blocked_id = m.user_b)
                           or (x.blocker_id = m.user_b and x.blocked_id = m.user_a))
       and case p_kind
             when 'match'   then m.status in ('active', 'waiting')
             when 'ended'   then m.status = 'ended' and m.end_reason = 'friendly'
             when 'silence' then m.status = 'ended' and m.end_reason = 'silence'
             else m.status = 'active'
           end)
$$;
revoke all on function private.push_allowed(uuid, uuid, uuid, text) from public, anon, authenticated;

create or replace function private.queue_push(p_recipient uuid, p_match uuid, p_kind text, p_sender uuid, p_text text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  r public.profiles;
  v_name text;
  v_preview text;
begin
  select * into r from public.profiles where id = p_recipient;
  if r.id is null or not r.push_enabled then return false; end if;
  if not private.push_allowed(p_match, p_recipient, p_sender, p_kind) then return false; end if;
  -- Hat die Person überhaupt ein Gerät angemeldet?
  if not exists (select 1 from public.push_tokens where user_id = p_recipient) then return false; end if;
  -- Nachrichten: höchstens 1 Benachrichtigung pro Chat und Minute (Hinweise zur Fokus-Regel immer)
  if p_kind in ('message', 'voice') and exists (
       select 1 from private.push_outbox o
        where o.recipient_id = p_recipient and o.match_id = p_match
          and o.kind in ('message', 'voice')
          and o.created_at > now() - interval '1 minute') then
    return false;
  end if;

  insert into private.push_outbox (recipient_id, match_id, kind) values (p_recipient, p_match, p_kind);

  if r.push_preview then
    select first_name into v_name from public.profiles where id = p_sender;
    v_preview := case when p_text is null then null
                      when char_length(p_text) > 80 then left(p_text, 79) || '…'
                      else p_text end;
  end if;

  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_secret')),
    body    := jsonb_build_object(
                 'recipient', p_recipient, 'match', p_match, 'kind', p_kind,
                 'name', v_name, 'text', v_preview),
    timeout_milliseconds := 5000
  );
  return true;
end $$;

-- Abschiedsnachricht löst keine «Neue Nachricht» aus (dafür kommt «ended»)
create or replace function private.on_message_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_other uuid := private.chat_partner(new.match_id, new.sender_id);
begin
  if v_other is not null and not new.farewell then
    perform private.queue_push(v_other, new.match_id,
      case when new.type = 'voice' then 'voice' else 'message' end,
      new.sender_id,
      case when new.type = 'text' and new.hidden_kind is null then new.body end);
  end if;
  return null;
end $$;

-- Neuer Match (auch wartend) → die andere Person benachrichtigen
create or replace function private.on_match_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_other uuid;
begin
  if new.status not in ('active', 'waiting') or v_actor is null or v_actor not in (new.user_a, new.user_b) then return null; end if;
  v_other := case when new.user_a = v_actor then new.user_b else new.user_a end;
  perform private.queue_push(v_other, new.id, 'match', v_actor, null);
  return null;
end $$;

-- ---------------------------------------------------------------
-- Nachrücken: wartende Matches (älteste zuerst) werden aktiv, wenn bei beiden Platz ist
-- ---------------------------------------------------------------
create function private.focus_fill() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_max integer := private.cfg_int('max_active_conversations', 3);
  r record;
  n integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('focus'));
  for r in
    select m.id, m.user_a, m.user_b
      from public.matches m
      join public.profiles a on a.id = m.user_a and a.account_status = 'active'
      join public.profiles b on b.id = m.user_b and b.account_status = 'active'
     where m.status = 'waiting' and m.unmatched_at is null
       and not exists (select 1 from public.blocks x
                        where (x.blocker_id = m.user_a and x.blocked_id = m.user_b)
                           or (x.blocker_id = m.user_b and x.blocked_id = m.user_a))
     order by m.created_at, m.id
  loop
    if private.focus_active_count(r.user_a) < v_max and private.focus_active_count(r.user_b) < v_max then
      update public.matches set status = 'active', active_since = now() where id = r.id;
      perform private.queue_push(r.user_a, r.id, 'open', r.user_b, null);
      perform private.queue_push(r.user_b, r.id, 'open', r.user_a, null);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function private.focus_fill() from public, anon, authenticated;

-- Wird ein aktives Gespräch beendet (freundlich, Stille, Blockieren, Melden), rückt jemand nach
create function private.focus_after_end() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'active' and new.status = 'ended' then
    if new.ended_at is null then
      update public.matches set ended_at = now() where id = new.id;
    end if;
    perform private.focus_fill();
  end if;
  return null;
end $$;

create trigger matches_focus_end after update of status on public.matches
  for each row execute function private.focus_after_end();

-- ---------------------------------------------------------------
-- Gespräch freundlich beenden (aktiv oder wartend)
-- ---------------------------------------------------------------
create function public.end_conversation(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  m       public.matches;
  v_other uuid;
begin
  perform pg_advisory_xact_lock(hashtext('focus'));
  select * into m from public.matches where id = p_match for update;
  if m.id is null or v_uid not in (m.user_a, m.user_b)
     or m.status not in ('active', 'waiting') or m.unmatched_at is not null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  v_other := case when m.user_a = v_uid then m.user_b else m.user_a end;
  if exists (select 1 from public.blocks b
              where (b.blocker_id = v_uid and b.blocked_id = v_other)
                 or (b.blocker_id = v_other and b.blocked_id = v_uid)) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;

  insert into public.messages (match_id, sender_id, type, farewell) values (p_match, v_uid, 'text', true);
  update public.matches
     set status = 'ended', ended_at = now(), ended_by = v_uid, end_reason = 'friendly'
   where id = p_match;
  perform private.queue_push(v_other, p_match, 'ended', v_uid, null);
end $$;
revoke all on function public.end_conversation(uuid) from public, anon;
grant execute on function public.end_conversation(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Stille: stündliche Prüfung (Erinnerung, dann Ende)
-- ---------------------------------------------------------------
create function private.focus_tick() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_quiet integer := private.cfg_int('focus_quiet_days', 14);
  v_warn  integer := private.cfg_int('focus_reminder_days', 3);
  r record;
  n_rem integer := 0;
  n_end integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('focus'));
  for r in
    select m.id, m.user_a, m.user_b, m.reminded_at,
           greatest(m.active_since, m.created_at,
                    (select max(x.created_at) from public.messages x where x.match_id = m.id)) as last_at
      from public.matches m
     where m.status = 'active' and m.unmatched_at is null
  loop
    if r.last_at < now() - make_interval(days => v_quiet)
       and r.reminded_at > r.last_at
       and r.reminded_at < now() - make_interval(days => v_warn) + interval '1 hour' then
      update public.matches set status = 'ended', ended_at = now(), end_reason = 'silence' where id = r.id;
      perform private.queue_push(r.user_a, r.id, 'silence', r.user_b, null);
      perform private.queue_push(r.user_b, r.id, 'silence', r.user_a, null);
      n_end := n_end + 1;
    elsif r.last_at < now() - make_interval(days => v_quiet - v_warn)
          and (r.reminded_at is null or r.reminded_at <= r.last_at) then
      update public.matches set reminded_at = now() where id = r.id;
      perform private.queue_push(r.user_a, r.id, 'reminder', r.user_b, null);
      perform private.queue_push(r.user_b, r.id, 'reminder', r.user_a, null);
      n_rem := n_rem + 1;
    end if;
  end loop;
  perform private.focus_fill();
  return jsonb_build_object('reminded', n_rem, 'ended', n_end);
end $$;
revoke all on function private.focus_tick() from public, anon, authenticated;

select cron.schedule('focus-tick', '41 * * * *', 'select private.focus_tick()');

-- ---------------------------------------------------------------
-- get_matches: zusätzlich Fokus-Angaben; beendete (freundlich/Stille) noch 7 Tage
-- ---------------------------------------------------------------
drop function public.get_matches();

create function public.get_matches()
returns table (
  match_id uuid, status text, matched_at timestamptz,
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[],
  last_message_at timestamptz, last_message_type public.message_type, last_message_body text,
  last_message_hidden boolean, last_from_me boolean, unread_count integer,
  last_message_farewell boolean, ended_at timestamptz, end_reason text, ended_by_me boolean,
  ends_at timestamptz, warn_at timestamptz
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid   uuid := private.require_active_user();
  v_quiet integer := private.cfg_int('focus_quiet_days', 14);
  v_warn  integer := private.cfg_int('focus_reminder_days', 3);
  v_keep  integer := private.cfg_int('focus_ended_visible_days', 7);
begin
  return query
    select m.id, m.status, m.created_at, k.*,
           lm.created_at, lm.type, lm.body, lm.hidden_kind is not null, lm.sender_id = v_uid,
           (select count(*)::integer from public.messages u
             where u.match_id = m.id and u.sender_id <> v_uid
               and u.created_at > coalesce((select r.last_read_at from public.chat_reads r
                                             where r.match_id = m.id and r.user_id = v_uid), '-infinity')),
           lm.farewell, m.ended_at, m.end_reason, m.ended_by = v_uid,
           case when m.status = 'active'
                then greatest(m.active_since, m.created_at, lm.created_at) + make_interval(days => v_quiet) end,
           case when m.status = 'active'
                then greatest(m.active_since, m.created_at, lm.created_at) + make_interval(days => v_quiet - v_warn) end
      from public.matches m
      cross join lateral (select case when m.user_a = v_uid then m.user_b else m.user_a end as other) o
      join public.profiles c on c.id = o.other and c.account_status = 'active'
      join lateral private.cards(v_uid, array[o.other]) k on true
      left join lateral (select x.created_at, x.type, x.body, x.hidden_kind, x.sender_id, x.farewell
                           from public.messages x where x.match_id = m.id
                          order by x.created_at desc limit 1) lm on true
     where v_uid in (m.user_a, m.user_b)
       and m.unmatched_at is null
       and (m.status <> 'ended'
            or (m.end_reason is not null and m.ended_at > now() - make_interval(days => v_keep)))
       and not exists (select 1 from public.blocks b
                        where (b.blocker_id = v_uid and b.blocked_id = o.other)
                           or (b.blocker_id = o.other and b.blocked_id = v_uid))
     order by coalesce(lm.created_at, m.created_at) desc;
end $$;
revoke all on function public.get_matches() from public, anon;
grant execute on function public.get_matches() to authenticated;

-- Zahl am Tab: beendete Gespräche zählen nur mit ungelesenen Nachrichten (Abschied)
create or replace function public.get_inbox_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid  uuid := private.require_active_user();
  v_keep integer := private.cfg_int('focus_ended_visible_days', 7);
begin
  return coalesce((
    select sum(case when x.unread > 0 then x.unread when x.opened or x.ended then 0 else 1 end)::integer
      from (
        select (select count(*) from public.messages u
                 where u.match_id = m.id and u.sender_id <> v_uid
                   and u.created_at > coalesce(r.last_read_at, '-infinity')) as unread,
               r.match_id is not null as opened,
               m.status = 'ended' as ended
          from public.matches m
          cross join lateral (select case when m.user_a = v_uid then m.user_b else m.user_a end as other) o
          join public.profiles c on c.id = o.other and c.account_status = 'active'
          left join public.chat_reads r on r.match_id = m.id and r.user_id = v_uid
         where v_uid in (m.user_a, m.user_b)
           and m.unmatched_at is null
           and (m.status <> 'ended'
                or (m.end_reason is not null and m.ended_at > now() - make_interval(days => v_keep)))
           and not exists (select 1 from public.blocks b
                            where (b.blocker_id = v_uid and b.blocked_id = o.other)
                               or (b.blocker_id = o.other and b.blocked_id = v_uid))
      ) x), 0);
end $$;
