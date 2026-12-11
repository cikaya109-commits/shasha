-- Wali-Modus: eine Frau lädt bis zu 2 Vertrauenspersonen ein (Link, 7 Tage, einmal gültig).
-- Der Wali meldet sich mit eigener Nummer an (ohne Heiratsprofil) und kann die Chats der Frau
-- NUR LESEN, und zwar nur Nachrichten ab dem Moment, in dem er dazukommt. Das Gegenüber sieht
-- «Wali liest mit». Die Frau kann den Wali jederzeit entfernen, der Wali kann selbst gehen.

insert into public.app_config (key, value) values ('max_guardians', '2'::jsonb), ('guardian_invite_days', '7'::jsonb)
on conflict (key) do nothing;

create table public.guardians (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  guardian_id uuid references auth.users (id) on delete cascade,
  relation    text not null check (relation in ('father', 'brother', 'uncle', 'son', 'other')),
  token_hash  text not null unique,
  status      text not null default 'pending' check (status in ('pending', 'active', 'removed')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  accepted_at timestamptz,
  removed_at  timestamptz,
  check (status <> 'active' or (guardian_id is not null and accepted_at is not null))
);
create index guardians_user on public.guardians (user_id);
create index guardians_guardian on public.guardians (guardian_id) where status = 'active';
create unique index guardians_one_per_pair on public.guardians (user_id, guardian_id) where status = 'active';
alter table public.guardians enable row level security;   -- kein direkter Zugriff, nur über Funktionen
revoke all on public.guardians from public, anon, authenticated;

-- Belegte Plätze: aktive Walis + offene, nicht abgelaufene Einladungen
create function private.guardian_slots_used(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.guardians
   where user_id = p_uid and (status = 'active' or (status = 'pending' and expires_at > now()))
$$;
revoke all on function private.guardian_slots_used(uuid) from public, anon, authenticated;

-- Frau: Einladung erstellen (Link enthält den Schlüssel; gespeichert wird nur sein Fingerabdruck)
create function public.guardian_invite(p_relation text)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        v_token text := private.new_invite_token();
begin
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.gender = 'female') then raise exception 'women_only'; end if;
  if p_relation is null or p_relation not in ('father', 'brother', 'uncle', 'son', 'other') then raise exception 'invalid_relation'; end if;
  perform pg_advisory_xact_lock(hashtext('guardian:' || v_uid::text));
  if private.guardian_slots_used(v_uid) >= private.cfg_int('max_guardians', 2) then raise exception 'too_many_guardians'; end if;
  return query
    insert into public.guardians (user_id, relation, token_hash, expires_at)
    values (v_uid, p_relation, private.token_hash(v_token), now() + make_interval(days => private.cfg_int('guardian_invite_days', 7)))
    returning guardians.id, v_token, guardians.expires_at;
end $$;
revoke all on function public.guardian_invite(text) from public, anon;
grant execute on function public.guardian_invite(text) to authenticated;

-- Frau: meine Walis (Nummer nur teilweise, zum Wiedererkennen)
create function public.my_guardians() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', g.id, 'relation', g.relation,
           'status', case when g.status = 'pending' and g.expires_at <= now() then 'expired' else g.status end,
           'created_at', g.created_at, 'expires_at', g.expires_at, 'accepted_at', g.accepted_at,
           'phone_end', case when g.status = 'active' then right(u.phone, 2) end) order by g.created_at), '[]'::jsonb)
    from public.guardians g left join auth.users u on u.id = g.guardian_id
   where g.user_id = auth.uid() and g.status <> 'removed'
     and not (g.status = 'pending' and g.expires_at <= now() - interval '30 days')
$$;
revoke all on function public.my_guardians() from public, anon;
grant execute on function public.my_guardians() to authenticated;

-- Frau: Wali entfernen bzw. Einladung zurückziehen (sofort wirksam)
create function public.remove_guardian(p_id uuid) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.guardians set status = 'removed', removed_at = now()
     where id = p_id and user_id = auth.uid() and status <> 'removed'
    returning 1)
  select exists (select 1 from done)
$$;
revoke all on function public.remove_guardian(uuid) from public, anon;
grant execute on function public.remove_guardian(uuid) to authenticated;

-- Link prüfen (auch ohne Anmeldung): nur Zustand, Vorname der Frau und Beziehung
create function public.guardian_invite_info(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
             'state', case when g.status = 'active' then 'used'
                           when g.status = 'removed' then 'invalid'
                           when g.expires_at <= now() then 'expired'
                           when p.account_status <> 'active' or p.deletion_requested_at is not null then 'invalid'
                           else 'open' end,
             'first_name', case when g.status = 'pending' and g.expires_at > now() then p.first_name end,
             'relation', g.relation)
      from public.guardians g join public.profiles p on p.id = g.user_id
     where g.token_hash = private.token_hash(p_token)), jsonb_build_object('state', 'invalid'))
$$;
revoke all on function public.guardian_invite_info(text) from public;
grant execute on function public.guardian_invite_info(text) to anon, authenticated;

-- Wali: Einladung annehmen (eigene Nummer, kein Heiratsprofil)
create function public.accept_guardian_invite(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
        g public.guardians%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from public.profiles where id = v_uid) then raise exception 'has_profile'; end if;
  select * into g from public.guardians where token_hash = private.token_hash(p_token) for update;
  if not found or g.status = 'removed' then raise exception 'invalid_invite'; end if;
  if g.status = 'active' then
    if g.guardian_id = v_uid then return jsonb_build_object('id', g.id); end if;  -- zweimal tippen ist ok
    raise exception 'invite_used';
  end if;
  if g.expires_at <= now() then raise exception 'invite_expired'; end if;
  if not exists (select 1 from public.profiles p where p.id = g.user_id and p.account_status = 'active' and p.deletion_requested_at is null) then
    raise exception 'invalid_invite';
  end if;
  if exists (select 1 from public.guardians x where x.user_id = g.user_id and x.guardian_id = v_uid and x.status = 'active') then
    raise exception 'already_guardian';
  end if;
  update public.guardians set guardian_id = v_uid, status = 'active', accepted_at = now() where id = g.id;
  return jsonb_build_object('id', g.id);
end $$;
revoke all on function public.accept_guardian_invite(text) from public, anon;
grant execute on function public.accept_guardian_invite(text) to authenticated;

-- Wali: selbst gehen
create function public.guardian_leave(p_id uuid) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.guardians set status = 'removed', removed_at = now()
     where id = p_id and guardian_id = auth.uid() and status = 'active'
    returning 1)
  select exists (select 1 from done)
$$;
revoke all on function public.guardian_leave(uuid) from public, anon;
grant execute on function public.guardian_leave(uuid) to authenticated;

-- Aktive Wali-Verbindung des angemeldeten Walis zu einer Frau (null = kein Zugang)
create function private.guardian_link(p_guardian_row uuid, p_viewer uuid) returns public.guardians
language sql stable security definer set search_path = '' as $$
  select g.* from public.guardians g
    join public.profiles p on p.id = g.user_id and p.account_status = 'active' and p.deletion_requested_at is null
   where g.id = p_guardian_row and g.guardian_id = p_viewer and g.status = 'active'
$$;
revoke all on function private.guardian_link(uuid, uuid) from public, anon, authenticated;

-- Wali: Übersicht (wen begleite ich, welche Chats)
create function public.guardian_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', g.id, 'first_name', p.first_name, 'relation', g.relation, 'since', g.accepted_at,
           'chats', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'match_id', m.id, 'first_name', o.first_name,
                      'age', date_part('year', age(o.birthdate))::int, 'city', o.city,
                      'last_at', (select max(x.created_at) from public.messages x where x.match_id = m.id and x.created_at >= g.accepted_at),
                      'count', (select count(*) from public.messages x where x.match_id = m.id and x.created_at >= g.accepted_at))
                    order by m.created_at desc)
               from public.matches m
               join public.profiles o on o.id = private.chat_partner(m.id, p.id)
              where p.id in (m.user_a, m.user_b)), '[]'::jsonb)) order by g.accepted_at), '[]'::jsonb)
    from public.guardians g
    join public.profiles p on p.id = g.user_id and p.account_status = 'active' and p.deletion_requested_at is null
   where g.guardian_id = auth.uid() and g.status = 'active'
$$;
revoke all on function public.guardian_overview() from public, anon;
grant execute on function public.guardian_overview() to authenticated;

-- Wali: Nachrichten eines Chats, nur ab Beitritt, nur lesen (ausgeblendete Inhalte bleiben ausgeblendet)
create function public.guardian_messages(p_guardian uuid, p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g public.guardians;
begin
  g := private.guardian_link(p_guardian, auth.uid());
  if g.id is null then raise exception 'not_available'; end if;
  if private.chat_partner(p_match, g.user_id) is null then raise exception 'not_available'; end if;
  return coalesce((
    select jsonb_agg(x order by x.created_at)
      from (select msg.id, (msg.sender_id = g.user_id) as from_her, msg.type,
                   case when msg.hidden_kind is null then msg.body end as body, msg.hidden_kind,
                   msg.audio_path, msg.duration_s, msg.created_at
              from public.messages msg
             where msg.match_id = p_match and msg.created_at >= g.accepted_at
             order by msg.created_at desc
             limit 300) x), '[]'::jsonb);
end $$;
revoke all on function public.guardian_messages(uuid, uuid) from public, anon;
grant execute on function public.guardian_messages(uuid, uuid) to authenticated;

-- Chat: liest ein Wali mit? (für beide im Chat sichtbar)
create function public.chat_wali_active(p_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.matches m
      join public.guardians g on g.user_id in (m.user_a, m.user_b) and g.status = 'active'
     where m.id = p_match and auth.uid() in (m.user_a, m.user_b))
$$;
revoke all on function public.chat_wali_active(uuid) from public, anon;
grant execute on function public.chat_wali_active(uuid) to authenticated;

-- Sprachnachrichten: auch ein aktiver Wali darf sie hören (nur ab seinem Beitritt)
create or replace function public.voice_access(p_viewer uuid, p_paths text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct m.audio_path
    from unnest(coalesce(p_paths, '{}')) as p(path)
    join public.messages m on m.audio_path = p.path and m.type = 'voice'
   where p_viewer is not null
     and (private.chat_partner(m.match_id, p_viewer) is not null
          or exists (select 1 from public.guardians g
                       join public.matches mt on mt.id = m.match_id and g.user_id in (mt.user_a, mt.user_b)
                       join public.profiles pf on pf.id = g.user_id and pf.account_status = 'active' and pf.deletion_requested_at is null
                      where g.guardian_id = p_viewer and g.status = 'active' and m.created_at >= g.accepted_at
                        and private.chat_partner(m.match_id, g.user_id) is not null))
$$;

-- Daten herunterladen: eigene Walis (ohne deren Nummer)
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
    'guardians', coalesce((select jsonb_agg(jsonb_build_object('relation', g.relation, 'status', g.status,
                            'invited_at', g.created_at, 'joined_at', g.accepted_at, 'removed_at', g.removed_at) order by g.created_at)
                           from public.guardians g where g.user_id = v_uid), '[]'::jsonb),
    'verifications', coalesce((select jsonb_agg(jsonb_build_object('type', v.type, 'status', v.status, 'at', v.created_at) order by v.created_at)
                                 from public.verifications v where v.user_id = v_uid), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;
