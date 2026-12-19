-- Daten-Export: Interesse mit Nachricht (Guthaben, Käufe, gesendete und erhaltene Nachrichten) ergänzen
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
                            'ended_at', m.ended_at) order by m.created_at)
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
