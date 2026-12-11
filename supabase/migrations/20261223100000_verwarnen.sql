-- Verwarnen: die Verwaltung schickt eine Verwarnung (Grund + kurzer Satz). Die Person sieht sie beim
-- nächsten Öffnen der App als ganze Seite und bestätigt mit «Verstanden». Zählt NICHT für die Nummern-Sperre.

create table private.user_warnings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  admin_id   uuid not null,
  report_id  uuid references public.reports (id) on delete set null,
  reason     text not null check (reason in ('messages', 'photos', 'rude', 'money', 'other')),
  note       text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  seen_at    timestamptz,
  check (reason <> 'other' or coalesce(btrim(note), '') <> '')
);
create index user_warnings_user on private.user_warnings (user_id, created_at);
revoke all on private.user_warnings from public, anon, authenticated;

-- Verwaltung: verwarnen (optional zu einer Meldung; diese gilt dann als geprüft)
create function public.admin_warn(p_user uuid, p_reason text, p_note text default null, p_report uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
        v_note  text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  if p_user = v_admin then raise exception 'not_self'; end if;
  if p_reason is null or p_reason not in ('messages', 'photos', 'rude', 'money', 'other') then raise exception 'invalid_reason'; end if;
  if p_reason = 'other' and v_note is null then raise exception 'note_required'; end if;
  if char_length(coalesce(v_note, '')) > 300 then raise exception 'note_too_long'; end if;
  if p_report is not null then
    update public.reports set status = 'reviewed' where id = p_report and reported_id = p_user and status = 'open';
    if not found then raise exception 'not_found'; end if;
  end if;
  insert into private.user_warnings (user_id, admin_id, report_id, reason, note)
  values (p_user, v_admin, p_report, p_reason, v_note);
  perform private.admin_log(v_admin, 'warn', p_user, p_report, p_reason || coalesce(': ' || v_note, ''));
  return private.admin_person(p_user);
end $$;
revoke all on function public.admin_warn(uuid, text, text, uuid) from public, anon;
grant execute on function public.admin_warn(uuid, text, text, uuid) to authenticated;

-- App: älteste noch nicht bestätigte Verwarnung (ohne wer gemeldet hat, ohne wer verwarnt hat)
create function public.my_open_warning() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', w.id, 'reason', w.reason, 'note', w.note, 'created_at', w.created_at)
    from private.user_warnings w
   where w.user_id = auth.uid() and w.seen_at is null
   order by w.created_at
   limit 1
$$;
revoke all on function public.my_open_warning() from public, anon;
grant execute on function public.my_open_warning() to authenticated;

create function public.acknowledge_warning(p_id uuid) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update private.user_warnings set seen_at = now()
     where id = p_id and user_id = auth.uid() and seen_at is null
    returning 1)
  select exists (select 1 from done)
$$;
revoke all on function public.acknowledge_warning(uuid) from public, anon;
grant execute on function public.acknowledge_warning(uuid) to authenticated;

-- Kurzinfo: Anzahl Verwarnungen (und unbestätigte)
create or replace function private.admin_person(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'first_name', p.first_name, 'gender', p.gender,
    'age', date_part('year', age(p.birthdate))::int, 'city', p.city, 'country', p.country,
    'phone', u.phone, 'created_at', p.created_at,
    'status', case when p.deletion_requested_at is not null then 'deleting'
                   when p.account_status = 'banned' then 'banned'
                   when p.review_paused_at is not null then 'paused'
                   else 'active' end,
    'is_demo', p.is_demo, 'verified_level', p.verified_level,
    'reports_open', (select count(*) from public.reports r where r.reported_id = p.id and r.status = 'open'),
    'reports_total', (select count(*) from public.reports r where r.reported_id = p.id),
    'strikes', private.phone_strike_count(u.phone),
    'warnings', (select count(*) from private.user_warnings w where w.user_id = p.id),
    'warnings_unseen', (select count(*) from private.user_warnings w where w.user_id = p.id and w.seen_at is null))
  from public.profiles p left join auth.users u on u.id = p.id
  where p.id = p_id
$$;

-- Profil in der Verwaltung: Liste der Verwarnungen
create or replace function public.admin_profile(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select private.admin_person(p.id) || jsonb_build_object(
            'nationality', p.nationality, 'job', p.job, 'education', p.education,
            'marital_status', p.marital_status, 'children', p.children,
            'about', p.about, 'ideal_partner', p.ideal_partner,
            'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'position', ph.position,
                                     'status', ph.moderation_status, 'reason', ph.moderation_reason) order by ph.position)
                                  from public.photos ph where ph.user_id = p.id), '[]'::jsonb),
            'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'note', r.note,
                                     'status', r.status, 'created_at', r.created_at) order by r.created_at desc)
                                   from public.reports r where r.reported_id = p.id), '[]'::jsonb),
            'warning_list', coalesce((select jsonb_agg(jsonb_build_object('reason', w.reason, 'note', w.note,
                                     'created_at', w.created_at, 'seen_at', w.seen_at) order by w.created_at desc)
                                   from private.user_warnings w where w.user_id = p.id), '[]'::jsonb))
            from public.profiles p where p.id = p_id);
end $$;

-- Daten herunterladen: erhaltene Verwarnungen gehören zu den eigenen Daten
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
       'consents', coalesce((select jsonb_agg(jsonb_build_object('kind', c.kind, 'version', c.version, 'accepted_at', c.accepted_at) order by c.accepted_at)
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
    'verifications', coalesce((select jsonb_agg(jsonb_build_object('type', v.type, 'status', v.status, 'at', v.created_at) order by v.created_at)
                                 from public.verifications v where v.user_id = v_uid), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;
