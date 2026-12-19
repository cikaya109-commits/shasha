-- Gespräch wieder aufnehmen (von der Gründerin freigegeben):
--  * nur nach «freundlich beenden», nur die Person, die beendet hat, darf fragen
--  * innerhalb von 3 Tagen nach dem Ende (resume_days), nur einmal pro Gespräch
--  * die andere Person muss zustimmen; beide brauchen einen freien Platz (Fokus-Regel)
--  * nach 14 Tagen Stille beendete Gespräche: kein Wiederaufnehmen (automatisches Ende bleibt)
--  * alte Nachrichten bleiben, man schreibt einfach weiter

insert into public.app_config (key, value) values ('resume_days', '3') on conflict (key) do nothing;

create table private.match_resumes (
  match_id     uuid primary key references public.matches (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  answered_at  timestamptz,
  accepted     boolean
);
alter table private.match_resumes enable row level security;
revoke all on private.match_resumes from public, anon, authenticated;

alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily', 'note', 'resume'));

create or replace function private.push_allowed(p_match uuid, p_recipient uuid, p_sender uuid, p_kind text) returns boolean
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
             when 'resume'  then m.status = 'ended' and m.end_reason = 'friendly'
             else m.status = 'active'
           end)
$$;

-- Offene Anfragen an mich (für grüne/rote Zahl)
create function private.resume_requests_for(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer
    from private.match_resumes r
    join public.matches m on m.id = r.match_id
   where p_uid in (m.user_a, m.user_b) and r.requester_id <> p_uid
     and r.answered_at is null
     and m.status = 'ended' and m.end_reason = 'friendly' and m.unmatched_at is null
     and m.ended_at > now() - make_interval(days => private.cfg_int('resume_days', 3));
$$;
revoke all on function private.resume_requests_for(uuid) from public, anon, authenticated;

-- App: Was ist bei diesem beendeten Gespräch möglich?
create function public.get_resume_status(p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        m public.matches;
        r private.match_resumes;
        v_until timestamptz;
        v_open boolean;
begin
  select * into m from public.matches where id = p_match;
  if m.id is null or v_uid not in (m.user_a, m.user_b) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  select * into r from private.match_resumes where match_id = p_match;
  v_until := m.ended_at + make_interval(days => private.cfg_int('resume_days', 3));
  v_open := m.status = 'ended' and m.end_reason = 'friendly' and m.unmatched_at is null and v_until > now();
  return jsonb_build_object(
    'can_request', coalesce(v_open and m.ended_by = v_uid and r.match_id is null, false),
    'pending_mine', coalesce(v_open and r.requester_id = v_uid and r.answered_at is null, false),
    'pending_for_me', coalesce(v_open and r.requester_id <> v_uid and r.answered_at is null, false),
    'declined', coalesce(r.requester_id = v_uid and r.accepted = false, false),
    'until', case when v_open then v_until end);
end $$;
revoke all on function public.get_resume_status(uuid) from public, anon;
grant execute on function public.get_resume_status(uuid) to authenticated;

-- Anfrage «Gespräch wieder aufnehmen» (Fehler als Antwort)
create function public.request_resume(p_match uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        m public.matches;
        v_other uuid;
begin
  perform pg_advisory_xact_lock(hashtext('focus'));
  select * into m from public.matches where id = p_match for update;
  if m.id is null or v_uid not in (m.user_a, m.user_b) or m.unmatched_at is not null
     or m.status <> 'ended' or m.end_reason is distinct from 'friendly' or m.ended_by is distinct from v_uid then
    return jsonb_build_object('error', 'not_available');
  end if;
  v_other := case when m.user_a = v_uid then m.user_b else m.user_a end;
  if m.ended_at <= now() - make_interval(days => private.cfg_int('resume_days', 3)) then
    return jsonb_build_object('error', 'resume_expired');
  end if;
  if exists (select 1 from private.match_resumes where match_id = p_match) then
    return jsonb_build_object('error', 'resume_used');
  end if;
  if not exists (select 1 from public.profiles where id = v_other and account_status = 'active')
     or exists (select 1 from public.blocks b
                 where (b.blocker_id = v_uid and b.blocked_id = v_other)
                    or (b.blocker_id = v_other and b.blocked_id = v_uid)) then
    return jsonb_build_object('error', 'not_available');
  end if;
  if private.focus_active_count(v_uid) >= private.cfg_int('max_active_conversations', 3) then
    return jsonb_build_object('error', 'focus_full');
  end if;
  insert into private.match_resumes (match_id, requester_id) values (p_match, v_uid);
  perform private.queue_push(v_other, p_match, 'resume', v_uid, null);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.request_resume(uuid) from public, anon;
grant execute on function public.request_resume(uuid) to authenticated;

-- Antwort der anderen Person (Ja → Gespräch wieder offen)
create function public.answer_resume(p_match uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        v_max integer := private.cfg_int('max_active_conversations', 3);
        m public.matches;
        r private.match_resumes;
begin
  perform pg_advisory_xact_lock(hashtext('focus'));
  select * into m from public.matches where id = p_match for update;
  select * into r from private.match_resumes where match_id = p_match for update;
  if m.id is null or v_uid not in (m.user_a, m.user_b) or r.match_id is null
     or r.requester_id = v_uid or r.answered_at is not null
     or m.status <> 'ended' or m.end_reason is distinct from 'friendly' or m.unmatched_at is not null then
    return jsonb_build_object('error', 'not_available');
  end if;
  if m.ended_at <= now() - make_interval(days => private.cfg_int('resume_days', 3)) then
    return jsonb_build_object('error', 'resume_expired');
  end if;
  if not coalesce(p_accept, false) then
    update private.match_resumes set answered_at = now(), accepted = false where match_id = p_match;
    return jsonb_build_object('ok', true, 'accepted', false);
  end if;
  if exists (select 1 from public.blocks b
              where (b.blocker_id = m.user_a and b.blocked_id = m.user_b)
                 or (b.blocker_id = m.user_b and b.blocked_id = m.user_a))
     or not exists (select 1 from public.profiles where id = r.requester_id and account_status = 'active') then
    return jsonb_build_object('error', 'not_available');
  end if;
  if private.focus_active_count(v_uid) >= v_max then
    return jsonb_build_object('error', 'focus_full');
  end if;
  if private.focus_active_count(r.requester_id) >= v_max then
    return jsonb_build_object('error', 'other_full');
  end if;
  update private.match_resumes set answered_at = now(), accepted = true where match_id = p_match;
  update public.matches
     set status = 'active', active_since = now(), ended_at = null, ended_by = null, end_reason = null, reminded_at = null
   where id = p_match;
  perform private.queue_push(r.requester_id, p_match, 'open', v_uid, null);
  return jsonb_build_object('ok', true, 'accepted', true);
end $$;
revoke all on function public.answer_resume(uuid, boolean) from public, anon;
grant execute on function public.answer_resume(uuid, boolean) to authenticated;

create or replace function private.inbox_count_for(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select sum(case when x.unread > 0 then x.unread when x.opened or x.ended or x.waiting then 0 else 1 end)::integer
      from (
        select (select count(*) from public.messages u
                 where u.match_id = m.id and u.sender_id <> p_uid
                   and u.created_at > coalesce(r.last_read_at, '-infinity')) as unread,
               r.match_id is not null as opened,
               m.status = 'ended' as ended,
               m.status = 'waiting' as waiting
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
      ) x), 0) + private.unseen_notes_for(p_uid) + private.resume_requests_for(p_uid);
$$;

create or replace function public.export_my_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
        v_out jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from private.data_exports where user_id = v_uid and created_at > now() - interval '24 hours') then
    raise exception 'export_limit' using errcode = 'check_violation';
  end if;
  insert into private.data_exports (user_id) values (v_uid);

  select jsonb_build_object(
    'export_created_at', now(),
    'account', jsonb_build_object(
       'id', v_uid,
       'phone', (select phone from auth.users where id = v_uid),
       'registered_at', (select created_at from auth.users where id = v_uid),
       'last_sign_in_at', (select last_sign_in_at from auth.users where id = v_uid),
       'last_app_open', (select at from private.app_last_open where user_id = v_uid),
       'consents', coalesce((select jsonb_agg(jsonb_build_object('kind', c.kind, 'version', c.version, 'accepted_at', c.accepted_at, 'withdrawn_at', c.withdrawn_at) order by c.accepted_at)
                              from public.consents c where c.user_id = v_uid), '[]'::jsonb)),
    'profile', (select to_jsonb(p) - 'is_tester' - 'is_demo' from public.profiles p where p.id = v_uid),
    'private_details', (select jsonb_build_object('mahr_note', d.mahr_note, 'mahr_shown_after_match', d.mahr_share) from public.private_details d where d.user_id = v_uid),
    'value_answers', coalesce((select jsonb_agg(jsonb_build_object('question', q.topic, 'answer', a.answer, 'accepted', a.accepted,
                                  'importance', a.importance, 'updated_at', a.updated_at) order by q.id)
                                 from public.value_answers a join public.value_questions q on q.id = a.question_id
                                where a.user_id = v_uid), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'position', ph.position, 'status', ph.moderation_status,
                           'created_at', ph.created_at, 'file', 'photos/' || ph.position || '.jpg', 'path', ph.path_full) order by ph.position)
                          from public.photos ph where ph.user_id = v_uid), '[]'::jsonb),
    'interest_given', coalesce((select jsonb_agg(jsonb_build_object('to', o.first_name, 'action', l.action, 'at', l.created_at) order by l.created_at)
                                  from public.likes l join public.profiles o on o.id = l.to_id where l.from_id = v_uid), '[]'::jsonb),
    'matches', coalesce((select jsonb_agg(jsonb_build_object('with', o.first_name, 'status', m.status, 'created_at', m.created_at,
                            'ended_at', m.ended_at,
                            'resume', (select jsonb_build_object('asked_by_me', r.requester_id = v_uid, 'asked_at', r.created_at,
                                                                 'answered_at', r.answered_at, 'accepted', r.accepted)
                                         from private.match_resumes r where r.match_id = m.id)) order by m.created_at)
                           from public.matches m
                           join public.profiles o on o.id = case when m.user_a = v_uid then m.user_b else m.user_a end
                          where v_uid in (m.user_a, m.user_b)), '[]'::jsonb),
    'messages_sent', coalesce((select jsonb_agg(jsonb_build_object('to', o.first_name, 'type', msg.type, 'text', msg.body,
                                 'hidden', msg.hidden_kind, 'duration_s', msg.duration_s, 'at', msg.created_at, 'audio_path', msg.audio_path) order by msg.created_at)
                                from public.messages msg
                                join public.matches m on m.id = msg.match_id
                                join public.profiles o on o.id = case when m.user_a = v_uid then m.user_b else m.user_a end
                               where msg.sender_id = v_uid), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('who', o.first_name, 'at', b.created_at) order by b.created_at)
                           from public.blocks b join public.profiles o on o.id = b.blocked_id where b.blocker_id = v_uid), '[]'::jsonb),
    'reports_made', coalesce((select jsonb_agg(jsonb_build_object('about', o.first_name, 'reason', r.reason, 'note', r.note,
                                'status', r.status, 'at', r.created_at) order by r.created_at)
                               from public.reports r join public.profiles o on o.id = r.reported_id where r.reporter_id = v_uid), '[]'::jsonb),
    'endorsements_about_you', coalesce((select jsonb_agg(jsonb_build_object('name', e.endorser_name, 'relation', e.relation,
                                          'years_known', e.years_known, 'text', e.text, 'visible', e.is_visible, 'at', e.created_at) order by e.created_at)
                                         from public.endorsements e where e.user_id = v_uid), '[]'::jsonb),
    'subscription', (select jsonb_build_object('product', s.product, 'store', s.store, 'status', s.status,
                       'expires_at', s.expires_at, 'will_renew', s.will_renew) from public.subscriptions s where s.user_id = v_uid),
    'gold_gifts_bought', coalesce((select jsonb_agg(jsonb_build_object('months', g.months, 'bought_at', g.created_at, 'valid_until', g.valid_until,
                                     'redeemed', g.redeemed_at is not null, 'voided', g.voided_at is not null) order by g.created_at)
                                    from private.gold_gifts g where g.buyer_id = v_uid), '[]'::jsonb),
    'gold_gifts_redeemed', coalesce((select jsonb_agg(jsonb_build_object('months', g.months, 'redeemed_at', g.redeemed_at) order by g.redeemed_at)
                                      from private.gold_gifts g where g.redeemed_by = v_uid), '[]'::jsonb),
    'gift_gold_until', (select until from private.gift_gold where user_id = v_uid),
    'interest_notes', jsonb_build_object(
       'credits', coalesce((select balance from private.note_credits where user_id = v_uid), 0),
       'purchases', coalesce((select jsonb_agg(jsonb_build_object('amount', x.amount, 'store', x.store, 'at', x.created_at,
                                 'refunded', x.voided_at is not null) order by x.created_at)
                                from private.note_purchases x where x.user_id = v_uid), '[]'::jsonb),
       'sent', coalesce((select jsonb_agg(jsonb_build_object('to', o.first_name, 'text', n.note, 'at', n.created_at,
                            'included_with_gold', n.source = 'gold_week') order by n.created_at)
                           from private.interest_notes n join public.profiles o on o.id = n.to_id where n.from_id = v_uid), '[]'::jsonb),
       'received', coalesce((select jsonb_agg(jsonb_build_object('from', o.first_name, 'text', n.note, 'at', n.created_at) order by n.created_at)
                               from private.interest_notes n join public.profiles o on o.id = n.from_id
                              where n.to_id = v_uid and n.hidden_at is null), '[]'::jsonb)),
    'invite', jsonb_build_object(
       'code', (select ic.code from private.invite_codes ic where ic.user_id = v_uid),
       'rewarded_total', (select count(*) from private.referrals x where x.inviter_id = v_uid and x.status = 'rewarded'),
       'invited_total', (select count(*) from private.referrals x where x.inviter_id = v_uid),
       'was_invited', exists (select 1 from private.referrals x where x.invitee_id = v_uid),
       'active_days_last_60', (select count(*) from private.app_days a where a.user_id = v_uid),
       'hint', (select jsonb_build_object('shown', n.shown_count, 'last_shown_at', n.last_shown_at, 'done', n.done)
                  from private.invite_nudges n where n.user_id = v_uid)),
    'warnings_received', coalesce((select jsonb_agg(jsonb_build_object('reason', w.reason, 'note', w.note,
                                    'at', w.created_at, 'seen_at', w.seen_at) order by w.created_at)
                                   from private.user_warnings w where w.user_id = v_uid), '[]'::jsonb),
    'guardians', coalesce((select jsonb_agg(jsonb_build_object('relation', g.relation, 'status', g.status,
                            'invited_at', g.created_at, 'joined_at', g.accepted_at, 'removed_at', g.removed_at) order by g.created_at)
                           from public.guardians g where g.user_id = v_uid), '[]'::jsonb),
    'verifications', coalesce((select jsonb_agg(jsonb_build_object('type', v.type, 'status', v.status, 'at', v.created_at) order by v.created_at)
                                 from public.verifications v where v.user_id = v_uid), '[]'::jsonb),
    'nikah_topics_done', coalesce((select jsonb_agg(jsonb_build_object('with', o.first_name, 'topic', n.topic, 'at', n.done_at) order by n.done_at)
                                     from public.nikah_topics n
                                     join public.matches m on m.id = n.match_id
                                     left join public.profiles o on o.id = case when m.user_a = v_uid then m.user_b else m.user_a end
                                    where n.user_id = v_uid), '[]'::jsonb),
    'screenshots_taken', coalesce((select jsonb_agg(jsonb_build_object('with', o.first_name, 'place', s.place, 'at', s.created_at) order by s.created_at)
                                     from public.screenshot_events s
                                     join public.matches m on m.id = s.match_id
                                     left join public.profiles o on o.id = case when m.user_a = v_uid then m.user_b else m.user_a end
                                    where s.user_id = v_uid), '[]'::jsonb),
    'calls', coalesce((select jsonb_agg(jsonb_build_object('with', o.first_name, 'kind', c.kind, 'status', c.status,
                         'i_called', c.caller_id = v_uid, 'at', c.created_at, 'seconds', private.call_seconds(c)) order by c.created_at)
                         from public.calls c
                         left join public.profiles o on o.id = case when c.caller_id = v_uid then c.callee_id else c.caller_id end
                        where v_uid in (c.caller_id, c.callee_id)), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;
