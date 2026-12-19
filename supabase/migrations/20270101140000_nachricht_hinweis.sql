-- Hinweis bei «Interesse mit Nachricht»:
--  * Benachrichtigung aufs Handy (ohne Name, ohne Text) → öffnet «Wer hat Interesse gezeigt»
--  * neue, ungelesene Nachrichten zählen in der grünen Zahl (Tab «Matches») und der roten Zahl (App-Symbol)
--  * gelesen = Seite «Wer hat Interesse gezeigt» geöffnet

alter table private.interest_notes add column seen_at timestamptz;

alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily', 'note'));
alter table private.push_outbox drop constraint push_outbox_match_needed;
alter table private.push_outbox add constraint push_outbox_match_needed
  check (kind in ('daily', 'note') or match_id is not null);

-- Ungelesene Nachrichten, die ich sehen darf (gleiche Regeln wie get_interest_notes)
create function private.unseen_notes_for(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from private.interest_notes n
   where n.to_id = p_uid and n.seen_at is null and n.hidden_at is null
     and n.created_at > now() - interval '90 days'
     and private.open_admirer(p_uid, n.from_id)
     and private.visible_pair(p_uid, n.from_id);
$$;
revoke all on function private.unseen_notes_for(uuid) from public, anon, authenticated;

-- Grüne Zahl / rote Zahl: Chats wie bisher + ungelesene Nachrichten mit Interesse
create or replace function private.inbox_count_for(p_uid uuid) returns integer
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
      ) x), 0) + private.unseen_notes_for(p_uid);
$$;
revoke all on function private.inbox_count_for(uuid) from public, anon, authenticated;

-- App: Zahl für die Karte auf der Matches-Seite
create function public.get_unseen_note_count() returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  return private.unseen_notes_for(private.require_active_user());
end $$;
revoke all on function public.get_unseen_note_count() from public, anon;
grant execute on function public.get_unseen_note_count() to authenticated;

-- App: Seite «Wer hat Interesse gezeigt» geöffnet → alle als gelesen markieren
create function public.mark_notes_seen() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  update private.interest_notes set seen_at = now() where to_id = v_uid and seen_at is null;
end $$;
revoke all on function public.mark_notes_seen() from public, anon;
grant execute on function public.mark_notes_seen() to authenticated;

-- Benachrichtigung, wenn eine Nachricht ankommt
create function private.on_interest_note_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
begin
  select * into r from public.profiles where id = new.to_id;
  if r.id is null or r.account_status <> 'active' or not r.push_enabled then return null; end if;
  if not exists (select 1 from public.profiles s where s.id = new.from_id and s.account_status = 'active') then return null; end if;
  if exists (select 1 from public.blocks b
              where (b.blocker_id = new.to_id and b.blocked_id = new.from_id)
                 or (b.blocker_id = new.from_id and b.blocked_id = new.to_id)) then
    return null;
  end if;
  if not exists (select 1 from public.push_tokens where user_id = new.to_id) then return null; end if;
  -- höchstens 1 solche Benachrichtigung pro 10 Minuten
  if exists (select 1 from private.push_outbox o
              where o.recipient_id = new.to_id and o.kind = 'note' and o.created_at > now() - interval '10 minutes') then
    return null;
  end if;

  insert into private.push_outbox (recipient_id, match_id, kind) values (new.to_id, null, 'note');
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_hook_secret')),
    body    := jsonb_build_object('recipient', new.to_id, 'match', null, 'kind', 'note'),
    timeout_milliseconds := 5000
  );
  return null;
end $$;
revoke all on function private.on_interest_note_push() from public, anon, authenticated;

create trigger interest_note_push after insert on private.interest_notes
  for each row execute function private.on_interest_note_push();
