-- Erfolgsgeschichten (von der Gründerin freigegeben, zuerst nur Text)
--  * eine Person aus einem Match schreibt die Geschichte, die andere stimmt zu («Ja, teilen» / «Nein, danke»)
--  * jede Person wählt selbst: Initiale oder Vorname, Webseite ja/nein
--  * danach prüft die Verwaltung (freigeben, kürzen, ablehnen); erst dann sichtbar
--  * jede Person kann jederzeit zurückziehen → sofort unsichtbar
--  * Webseite nur, wenn beide die Webseite erlaubt haben (Webseite selbst kommt später)
--  * Konto gelöscht: Personen-Verweis wird leer, die freigegebene Geschichte (nur Initialen/Vornamen) bleibt,
--    bis jemand die Zustimmung zurückzieht (über die App oder per E-Mail an uns)

create table private.success_stories (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid unique references public.matches (id) on delete set null,
  a_id         uuid references public.profiles (id) on delete set null,   -- hat die Geschichte geschrieben
  b_id         uuid references public.profiles (id) on delete set null,   -- stimmt zu
  a_name       text not null,
  b_name       text,
  a_consent_at timestamptz not null default now(),
  b_consent_at timestamptz,
  a_public     boolean not null default false,
  b_public     boolean,
  story        text not null check (char_length(story) between 20 and 600),
  city         text check (city is null or char_length(city) <= 40),
  nikah        text check (nikah is null or char_length(nikah) <= 40),
  status       text not null default 'waiting' check (status in ('waiting', 'review', 'approved', 'rejected', 'declined', 'withdrawn')),
  reviewed_at  timestamptz,
  withdrawn_at timestamptz,
  created_at   timestamptz not null default now()
);
alter table private.success_stories enable row level security;
revoke all on private.success_stories from public, anon, authenticated;

alter table private.push_outbox drop constraint push_outbox_kind_check;
alter table private.push_outbox add constraint push_outbox_kind_check
  check (kind in ('message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily', 'note', 'resume', 'eid', 'story'));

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
             when 'story'   then true
             else m.status = 'active'
           end)
$$;


-- «A.» oder «Amina»
create function private.story_name(p_uid uuid, p_mode text) returns text
language sql stable security definer set search_path = '' as $$
  select case when p_mode = 'first_name' then btrim(p.first_name)
              else upper(left(btrim(p.first_name), 1)) || '.' end
    from public.profiles p where p.id = p_uid;
$$;
revoke all on function private.story_name(uuid, text) from public, anon, authenticated;

-- Text säubern und prüfen (wie Profiltexte); null = in Ordnung, sonst Fehlercode
create function private.story_text_error(p_text text, p_min integer, p_max integer) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p_text is null then null
    when char_length(p_text) < p_min or char_length(p_text) > p_max then 'story_length'
    when private.contact_kind(p_text) is not null then 'story_contact'
    when private.text_flag(p_text, false) is not null then 'story_not_allowed'
  end;
$$;
revoke all on function private.story_text_error(text, integer, integer) from public, anon, authenticated;

create function private.story_clean(p_text text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(private.strip_invisible(coalesce(p_text, '')), '\s+', ' ', 'g')), '');
$$;
revoke all on function private.story_clean(text) from public, anon, authenticated;

-- Geschichte für ein Match starten
create function public.start_success_story(p_match uuid, p_story text, p_city text, p_nikah text,
                                           p_name_mode text, p_public boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid   uuid := private.require_active_user();
        m       public.matches;
        v_other uuid;
        v_story text := private.story_clean(p_story);
        v_city  text := private.story_clean(p_city);
        v_nikah text := private.story_clean(p_nikah);
        v_err   text;
begin
  if not public.rate_limit_hit(v_uid, 'success_story', 10, 86400) then
    return jsonb_build_object('error', 'too_many_attempts');
  end if;
  select * into m from public.matches where id = p_match;
  if m.id is null or v_uid not in (m.user_a, m.user_b) or m.unmatched_at is not null then
    return jsonb_build_object('error', 'not_available');
  end if;
  v_other := case when m.user_a = v_uid then m.user_b else m.user_a end;
  if exists (select 1 from public.blocks b
              where (b.blocker_id = v_uid and b.blocked_id = v_other) or (b.blocker_id = v_other and b.blocked_id = v_uid))
     or not exists (select 1 from public.profiles where id = v_other and account_status = 'active') then
    return jsonb_build_object('error', 'not_available');
  end if;
  v_err := coalesce(private.story_text_error(coalesce(v_story, ''), 20, 600),
                    private.story_text_error(v_city, 2, 40), private.story_text_error(v_nikah, 2, 40));
  if v_err is not null then return jsonb_build_object('error', v_err); end if;
  if exists (select 1 from private.success_stories where match_id = p_match and status not in ('declined', 'withdrawn')) then
    return jsonb_build_object('error', 'story_exists');
  end if;
  delete from private.success_stories where match_id = p_match;
  insert into private.success_stories (match_id, a_id, b_id, a_name, a_public, story, city, nikah)
  values (p_match, v_uid, v_other, private.story_name(v_uid, p_name_mode), coalesce(p_public, false), v_story, v_city, v_nikah);
  perform private.queue_push(v_other, p_match, 'story', v_uid, null);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.start_success_story(uuid, text, text, text, text, boolean) from public, anon;
grant execute on function public.start_success_story(uuid, text, text, text, text, boolean) to authenticated;

-- Was gibt es zu diesem Match? (nur die beiden Personen)
create function public.get_story_for_match(p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        m public.matches;
        st private.success_stories;
begin
  select * into m from public.matches where id = p_match;
  if m.id is null or v_uid not in (m.user_a, m.user_b) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  select * into st from private.success_stories where match_id = p_match;
  if st.id is null then return null; end if;
  return jsonb_build_object(
    'status', st.status, 'mine', st.a_id = v_uid, 'story', st.story, 'city', st.city, 'nikah', st.nikah,
    'names', st.a_name || coalesce(' & ' || st.b_name, ''),
    'my_public', case when st.a_id = v_uid then st.a_public else st.b_public end,
    'created_at', st.created_at);
end $$;
revoke all on function public.get_story_for_match(uuid) from public, anon;
grant execute on function public.get_story_for_match(uuid) to authenticated;

-- Die andere Person: «Ja, teilen» / «Nein, danke»
create function public.answer_success_story(p_match uuid, p_accept boolean, p_name_mode text, p_public boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        st private.success_stories;
begin
  select * into st from private.success_stories where match_id = p_match for update;
  if st.id is null or st.b_id is distinct from v_uid or st.status <> 'waiting' then
    return jsonb_build_object('error', 'not_available');
  end if;
  if not coalesce(p_accept, false) then
    update private.success_stories set status = 'declined' where id = st.id;
    return jsonb_build_object('ok', true, 'accepted', false);
  end if;
  update private.success_stories
     set b_consent_at = now(), b_name = private.story_name(v_uid, p_name_mode), b_public = coalesce(p_public, false), status = 'review'
   where id = st.id;
  return jsonb_build_object('ok', true, 'accepted', true);
end $$;
revoke all on function public.answer_success_story(uuid, boolean, text, boolean) from public, anon;
grant execute on function public.answer_success_story(uuid, boolean, text, boolean) to authenticated;

-- Zustimmung zurückziehen (jede der beiden Personen, jederzeit)
create function public.withdraw_success_story(p_match uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
        st private.success_stories;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = 'insufficient_privilege'; end if;
  select * into st from private.success_stories where match_id = p_match for update;
  if st.id is null or v_uid not in (coalesce(st.a_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(st.b_id, '00000000-0000-0000-0000-000000000000'::uuid))
     or st.status in ('withdrawn', 'declined', 'rejected') then
    return jsonb_build_object('error', 'not_available');
  end if;
  update private.success_stories set status = 'withdrawn', withdrawn_at = now() where id = st.id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.withdraw_success_story(uuid) from public, anon;
grant execute on function public.withdraw_success_story(uuid) to authenticated;

-- Freigegebene Geschichten für die App (Entdecken). p_web = true: nur die, die beide für die Webseite erlaubt haben
-- (für eine spätere Webseite; Besucher ohne Konto haben bewusst keinen Zugriff auf Funktionen mit erweiterten Rechten)
create function public.get_success_stories(p_web boolean default false)
returns table (id uuid, names text, city text, nikah text, story text, approved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select st.id, st.a_name || ' & ' || st.b_name, st.city, st.nikah, st.story, st.reviewed_at
    from private.success_stories st
   where st.status = 'approved' and st.b_consent_at is not null
     and (not coalesce(p_web, false) or (st.a_public and st.b_public))
   order by st.reviewed_at desc
   limit 20;
$$;
revoke all on function public.get_success_stories(boolean) from public, anon;
grant execute on function public.get_success_stories(boolean) to authenticated;

-- Verwaltung: Geschichten prüfen
create function public.admin_success_stories() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', st.id, 'status', st.status, 'names', st.a_name || coalesce(' & ' || st.b_name, ''),
                       'story', st.story, 'city', st.city, 'nikah', st.nikah,
                       'website', coalesce(st.a_public and st.b_public, false), 'created_at', st.created_at,
                       'a', private.admin_person(st.a_id), 'b', private.admin_person(st.b_id))
                     order by (st.status = 'review') desc, st.created_at desc)
      from private.success_stories st
     where st.status in ('review', 'approved')), '[]'::jsonb);
end $$;
revoke all on function public.admin_success_stories() from public, anon;
grant execute on function public.admin_success_stories() to authenticated;

create function public.admin_review_story(p_id uuid, p_approve boolean, p_story text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
        v_story text := private.story_clean(p_story);
        st private.success_stories;
begin
  select * into st from private.success_stories where id = p_id for update;
  if st.id is null or st.status not in ('review', 'approved') then
    return jsonb_build_object('error', 'not_available');
  end if;
  if coalesce(p_approve, false) then
    if v_story is not null and (char_length(v_story) < 20 or char_length(v_story) > 600) then
      return jsonb_build_object('error', 'story_length');
    end if;
    update private.success_stories
       set status = 'approved', reviewed_at = coalesce(reviewed_at, now()), story = coalesce(v_story, story)
     where id = p_id;
    perform private.admin_log(v_admin, 'story_approve', st.a_id, null, left(coalesce(v_story, st.story), 200));
  else
    update private.success_stories set status = 'rejected', reviewed_at = now() where id = p_id;
    perform private.admin_log(v_admin, 'story_reject', st.a_id, null, null);
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_review_story(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_story(uuid, boolean, text) to authenticated;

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
    'success_stories', coalesce((select jsonb_agg(jsonb_build_object('status', st.status, 'story', st.story, 'city', st.city, 'nikah', st.nikah,
                                  'my_name', case when st.a_id = v_uid then st.a_name else st.b_name end,
                                  'my_consent_at', case when st.a_id = v_uid then st.a_consent_at else st.b_consent_at end,
                                  'website_allowed', case when st.a_id = v_uid then st.a_public else st.b_public end,
                                  'created_at', st.created_at, 'withdrawn_at', st.withdrawn_at) order by st.created_at)
                                 from private.success_stories st where v_uid in (st.a_id, st.b_id)), '[]'::jsonb),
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
