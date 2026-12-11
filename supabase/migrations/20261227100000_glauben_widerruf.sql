-- Zustimmung zu Glaubensangaben widerrufen (Art. 9 DSGVO / DSG: jederzeit, ohne Nachteil für das Konto).
-- Glaubensangaben in shayra.: Antworten im Werte-Fragebogen (value_answers) und Kopftuch/Niqab (profiles.cover).
-- Widerruf: beides sofort löschen, Nachweis mit Datum; neu speichern erst nach erneuter Zustimmung.

alter table public.consents add column withdrawn_at timestamptz;

create function private.has_faith_consent(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.consents
                  where user_id = p_user and kind = 'faith_data' and withdrawn_at is null)
$$;
revoke all on function private.has_faith_consent(uuid) from public, anon, authenticated;

-- Stand für die eigene Person
create function public.my_faith_consent() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'active', private.has_faith_consent(auth.uid()),
    'accepted_at', (select max(accepted_at) from public.consents where user_id = auth.uid() and kind = 'faith_data' and withdrawn_at is null),
    'withdrawn_at', (select max(withdrawn_at) from public.consents where user_id = auth.uid() and kind = 'faith_data'))
$$;
revoke all on function public.my_faith_consent() from public, anon;
grant execute on function public.my_faith_consent() to authenticated;

-- Widerrufen: Nachweis + Glaubensangaben löschen
create function public.withdraw_faith_consent() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then raise exception 'not_registered'; end if;
  update public.consents set withdrawn_at = now()
   where user_id = v_uid and kind = 'faith_data' and withdrawn_at is null;
  delete from public.value_answers where user_id = v_uid;
  update public.profiles set cover = null where id = v_uid and cover is not null;
  return true;
end $$;
revoke all on function public.withdraw_faith_consent() from public, anon;
grant execute on function public.withdraw_faith_consent() to authenticated;

-- Wieder zustimmen (aktuelle Fassung der Texte)
create function public.give_faith_consent() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
        v_version text := coalesce((select value #>> '{}' from public.app_config where key = 'legal_version'), '1');
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then raise exception 'not_registered'; end if;
  if private.has_faith_consent(v_uid) then return true; end if;
  insert into public.consents (user_id, kind, version) values (v_uid, 'faith_data', v_version)
  on conflict (user_id, kind, version) do update set accepted_at = now(), withdrawn_at = null;
  return true;
end $$;
revoke all on function public.give_faith_consent() from public, anon;
grant execute on function public.give_faith_consent() to authenticated;

-- Ohne Zustimmung keine Glaubensangaben speichern
create function private.answers_need_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_faith_consent(new.user_id) then raise exception 'faith_consent_missing'; end if;
  return new;
end $$;
revoke all on function private.answers_need_consent() from public, anon, authenticated;
create trigger value_answers_need_consent before insert or update on public.value_answers
  for each row execute function private.answers_need_consent();

create function private.cover_needs_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.cover is not null and new.cover is distinct from old.cover and not private.has_faith_consent(new.id) then
    raise exception 'faith_consent_missing';
  end if;
  return new;
end $$;
revoke all on function private.cover_needs_consent() from public, anon, authenticated;
create trigger profiles_cover_needs_consent before update of cover on public.profiles
  for each row execute function private.cover_needs_consent();

-- Daten-Export: Widerruf mit Datum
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
                                 from public.verifications v where v.user_id = v_uid), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;

