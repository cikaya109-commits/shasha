-- Anrufe: (1) Blockieren, Match-Ende, gesperrtes/pausiertes/gelöschtes Konto beenden laufende Anrufe sofort.
--         (2) Der Wali sieht Anrufe als Eintrag im Chat («Videoanruf · 12 Min.»), nie Inhalt.

-- Offene Anrufe beenden: klingelnd → verpasst, laufend → beendet. Die App beider Seiten
-- bekommt die Änderung live (Tabelle calls) und legt auf.
create function private.calls_cut(p_match uuid, p_a uuid, p_b uuid) returns void
language sql security definer set search_path = '' as $$
  update public.calls
     set status = case when status = 'ringing' then 'missed' else 'ended' end,
         ended_at = now()
   where status in ('ringing', 'active')
     and (match_id = p_match
          or (p_b is null and p_a in (caller_id, callee_id))
          or (p_b is not null and ((caller_id = p_a and callee_id = p_b) or (caller_id = p_b and callee_id = p_a))));
$$;
revoke all on function private.calls_cut(uuid, uuid, uuid) from public, anon, authenticated;

create function private.calls_end_on_match() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'active' or new.unmatched_at is not null then
    perform private.calls_cut(new.id, null, null);
  end if;
  return null;
end $$;
revoke all on function private.calls_end_on_match() from public, anon, authenticated;
create trigger matches_end_calls after update of status, unmatched_at on public.matches
  for each row when (old.status is distinct from new.status or old.unmatched_at is distinct from new.unmatched_at)
  execute function private.calls_end_on_match();

create function private.calls_end_on_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.calls_cut(null, new.blocker_id, new.blocked_id);
  return null;
end $$;
revoke all on function private.calls_end_on_block() from public, anon, authenticated;
create trigger blocks_end_calls after insert on public.blocks
  for each row execute function private.calls_end_on_block();

create function private.calls_end_on_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.account_status <> 'active' or new.is_paused or new.deletion_requested_at is not null then
    perform private.calls_cut(null, new.id, null);
  end if;
  return null;
end $$;
revoke all on function private.calls_end_on_profile() from public, anon, authenticated;
create trigger profiles_end_calls after update of account_status, is_paused, deletion_requested_at on public.profiles
  for each row when (old.account_status is distinct from new.account_status
                     or old.is_paused is distinct from new.is_paused
                     or old.deletion_requested_at is distinct from new.deletion_requested_at)
  execute function private.calls_end_on_profile();

-- Dauer eines Anrufs in Sekunden (nur angenommene Anrufe)
create function private.call_seconds(c public.calls) returns integer
language sql stable set search_path = '' as $$
  select case when c.started_at is null then null
              else greatest(0, extract(epoch from
                     least(coalesce(c.ended_at, now()), c.started_at + make_interval(secs => c.max_seconds)) - c.started_at))::integer end;
$$;
revoke all on function private.call_seconds(public.calls) from public, anon, authenticated;

-- Chat: Anruf-Einträge (die App zeigt sie, solange ein Wali mitliest – so sehen beide, was der Wali sieht)
create function public.call_log(p_match uuid)
returns table (kind text, status text, by_me boolean, created_at timestamptz, seconds integer)
language sql stable security definer set search_path = '' as $$
  select c.kind, c.status, c.caller_id = auth.uid(), c.created_at, private.call_seconds(c)
    from public.calls c
   where c.match_id = p_match
     and auth.uid() in (c.caller_id, c.callee_id)
     and c.status in ('ended', 'missed', 'declined')
   order by c.created_at desc
   limit 200;
$$;
revoke all on function public.call_log(uuid) from public, anon;
grant execute on function public.call_log(uuid) to authenticated;

-- Wali: Nachrichten wie bisher, dazu Anrufe ab Beitritt (Art, wer angerufen hat, Dauer – kein Inhalt)
create or replace function public.guardian_messages(p_guardian uuid, p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g public.guardians;
begin
  g := private.guardian_link(p_guardian, auth.uid());
  if g.id is null then raise exception 'not_available'; end if;
  if private.chat_partner(p_match, g.user_id) is null then raise exception 'not_available'; end if;
  return coalesce((
    select jsonb_agg(x order by x.created_at)
      from (
        (select msg.id, (msg.sender_id = g.user_id) as from_her, msg.type::text as type,
                case when msg.hidden_kind is null then msg.body end as body, msg.hidden_kind,
                msg.audio_path, msg.duration_s, msg.created_at,
                null::text as call_kind, null::text as call_status, null::integer as call_seconds
           from public.messages msg
          where msg.match_id = p_match and msg.created_at >= g.accepted_at
          order by msg.created_at desc
          limit 300)
        union all
        (select c.id, (c.caller_id = g.user_id), 'call', null, null, null, null, c.created_at,
                c.kind, c.status, private.call_seconds(c)
           from public.calls c
          where c.match_id = p_match and c.created_at >= g.accepted_at
            and c.status in ('ended', 'missed', 'declined')
          order by c.created_at desc
          limit 100)) x), '[]'::jsonb);
end $$;
