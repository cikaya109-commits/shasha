-- Bildschirmfoto-Hinweis: Macht jemand im Chat oder auf dem Match-Profil ein Bildschirmfoto,
-- sieht die andere Person im Chat «… hat ein Bildschirmfoto gemacht».
-- Höchstens ein Eintrag pro Person, Match und Minute. Nur über Funktionen.
-- Schalter in app_config.features: screenshot_notice (Hinweis), block_capture (Bildschirm schwarz bei Foto/Aufnahme).

update public.app_config
   set value = value || '{"screenshot_notice": true, "block_capture": false}'::jsonb
 where key = 'features';

create table public.screenshot_events (
  id         bigint generated always as identity primary key,
  match_id   uuid not null references public.matches (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  place      text not null check (place in ('chat', 'profile')),
  created_at timestamptz not null default now()
);
create index screenshot_events_match on public.screenshot_events (match_id, created_at desc);
alter table public.screenshot_events enable row level security;
revoke all on public.screenshot_events from public, anon, authenticated;

create function public.note_screenshot(p_match uuid, p_place text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not private.nikah_match_ok(p_match, v_uid, false) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.screenshot_events
              where match_id = p_match and user_id = v_uid and created_at > now() - interval '1 minute') then
    return false;
  end if;
  insert into public.screenshot_events (match_id, user_id, place) values (p_match, v_uid, p_place);
  return true;
end $$;
revoke all on function public.note_screenshot(uuid, text) from public, anon;
grant execute on function public.note_screenshot(uuid, text) to authenticated;

create function public.get_screenshot_events(p_match uuid)
returns table (by_me boolean, place text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not private.nikah_match_ok(p_match, v_uid, false) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  return query
    select s.user_id = v_uid, s.place, s.created_at
      from public.screenshot_events s
     where s.match_id = p_match
     order by s.created_at desc
     limit 50;
end $$;
revoke all on function public.get_screenshot_events(uuid) from public, anon;
grant execute on function public.get_screenshot_events(uuid) to authenticated;

-- Daten-Export: eigene Bildschirmfoto-Einträge gehören dazu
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
       'consents', coalesce((select jsonb_agg(jsonb_build_object('kind', c.kind, 'version', c.version, 'accepted_at', c.accepted_at, 'withdrawn_at', c.withdrawn_at) order by c.accepted_at)
                              from public.consents c where c.user_id = v_uid), '[]'::jsonb)),
    'profile', (select to_jsonb(p) - 'is_tester' - 'is_demo' from public.profiles p where p.id = v_uid),
    'private_details', (select jsonb_build_object('mahr_note', d.mahr_note) from public.private_details d where d.user_id = v_uid),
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
                                    where s.user_id = v_uid), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;
