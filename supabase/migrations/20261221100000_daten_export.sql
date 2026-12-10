-- Meine Daten herunterladen (Etappe 7.3, Recht auf Auskunft und Datenübertragbarkeit)
-- Die Serverfunktion «data-export» holt mit dem Login der Person deren eigene Daten (export_my_data),
-- legt sie mit den eigenen Fotos in eine ZIP-Datei (private Ablage «exports») und gibt einen
-- Link zurück, der 1 Stunde gilt. Höchstens 1 Anforderung pro 24 Stunden; Dateien nach 24 h gelöscht.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exports', 'exports', false, 52428800, array['application/zip'])
on conflict (id) do nothing;
-- Keine Regeln für die App: nur der Server (Dienstschlüssel) liest und schreibt in «exports».

create table private.data_exports (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  path       text,                        -- null, sobald die Datei gelöscht ist
  created_at timestamptz not null default now()
);
create index data_exports_user_idx on private.data_exports (user_id, created_at desc);
revoke all on private.data_exports from public, anon, authenticated;

-- Alle eigenen Daten. Nur für sich selbst; auch gesperrte Konten und Konten in Löschung dürfen.
-- Nicht enthalten: Profile anderer, Nachrichten anderer, wer dich gemeldet hat.
create function public.export_my_data() returns jsonb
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
                                 'hidden', msg.hidden_kind, 'duration_s', msg.duration_s, 'at', msg.created_at) order by msg.created_at)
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
    'verifications', coalesce((select jsonb_agg(jsonb_build_object('type', v.type, 'status', v.status, 'at', v.created_at) order by v.created_at)
                                 from public.verifications v where v.user_id = v_uid), '[]'::jsonb)
  ) into v_out;
  return v_out;
end $$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- Der Server merkt sich die Datei (zum Löschen nach 24 Stunden)
create function public.export_saved(p_user uuid, p_path text) returns void
language sql security definer set search_path = '' as $$
  update private.data_exports set path = p_path
   where id = (select id from private.data_exports where user_id = p_user order by created_at desc limit 1)
$$;
revoke all on function public.export_saved(uuid, text) from public, anon, authenticated;
grant execute on function public.export_saved(uuid, text) to service_role;

-- Fehlgeschlagene Anforderung zählt nicht (z. B. Server-Fehler beim Zusammenstellen)
create function public.export_failed(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.data_exports
   where id = (select id from private.data_exports where user_id = p_user and path is null order by created_at desc limit 1)
$$;
revoke all on function public.export_failed(uuid) from public, anon, authenticated;
grant execute on function public.export_failed(uuid) to service_role;

-- Dateien älter als 24 Stunden in den Papierkorb (die stündliche Aufräum-Funktion löscht sie)
create function private.expire_exports() returns void
language sql security definer set search_path = '' as $$
  with old as (
    select id, path from private.data_exports
     where path is not null and created_at < now() - interval '24 hours'
     for update),
  cleared as (
    update private.data_exports d set path = null from old where d.id = old.id)
  insert into private.storage_trash (bucket, path) select 'exports', path from old
  on conflict do nothing;
$$;
revoke all on function private.expire_exports() from public, anon, authenticated;

-- Stündlicher Aufruf: zuerst alte Exporte vormerken (sonst unverändert aus 20261219100000_konto_loeschen.sql)
create or replace function private.account_purge_tick() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.expire_exports();
  if not exists (select 1 from public.purge_due_accounts(1))
     and not exists (select 1 from private.storage_trash) then
    return false;
  end if;
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'account_purge_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'account_purge_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  return true;
end $$;
