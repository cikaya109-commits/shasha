-- Verwaltung (Etappe 7.2): Meldungen, Fotos prüfen, Konto suchen, Protokoll
-- Anmeldung nur mit E-Mail + Passwort + Code aus einer Authenticator-App (aal2).
-- Nur E-Mail-Adressen aus private.admin_emails dürfen ein E-Mail-Konto anlegen.
-- Die Liste wird direkt in der Datenbank gepflegt (nie im Code).
-- Jede Verwaltungs-Funktion prüft: Admin + zweiter Schritt erledigt. Jede Aktion landet im Protokoll.

create table private.admin_emails (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
revoke all on private.admin_emails from public, anon, authenticated;

-- E-Mail-Konten nur für erlaubte Adressen (die App selbst nutzt nur Telefon-Konten)
create function private.guard_email_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null and new.email <> ''
     and (tg_op = 'INSERT' or new.email is distinct from old.email)
     and not exists (select 1 from private.admin_emails a where a.email = lower(new.email)) then
    raise exception 'email_signup_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
revoke all on function private.guard_email_signup() from public, anon, authenticated;

create trigger guard_email_signup before insert or update of email on auth.users
  for each row execute function private.guard_email_signup();

-- Ist die angemeldete Person Admin (bestätigte, erlaubte E-Mail)?
create function private.is_admin_user(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join private.admin_emails a on a.email = lower(u.email)
                  where u.id = p_uid and u.email_confirmed_at is not null)
$$;
revoke all on function private.is_admin_user(uuid) from public, anon, authenticated;

create function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.is_admin_user(v_uid) then
    raise exception 'admin_required' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'mfa_required' using errcode = 'insufficient_privilege';
  end if;
  return v_uid;
end $$;
revoke all on function private.require_admin() from public, anon, authenticated;

-- Für die Anmeldeseite: Admin? (ohne Daten, nur ja/nein für die eigene Person)
create function public.admin_whoami() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin_user(auth.uid())
$$;
revoke all on function public.admin_whoami() from public, anon;
grant execute on function public.admin_whoami() to authenticated;

-- ---------------------------------------------------------------
-- Protokoll (nur anfügen, nie ändern)
-- ---------------------------------------------------------------
create table private.admin_actions (
  id         bigint generated always as identity primary key,
  admin_id   uuid not null,
  action     text not null,
  target_id  uuid,
  report_id  uuid,
  note       text,
  created_at timestamptz not null default now()
);
revoke all on private.admin_actions from public, anon, authenticated;

create function private.admin_log(p_admin uuid, p_action text, p_target uuid, p_report uuid default null, p_note text default null)
returns void language sql security definer set search_path = '' as $$
  insert into private.admin_actions (admin_id, action, target_id, report_id, note)
  values (p_admin, p_action, p_target, p_report, left(p_note, 500));
$$;
revoke all on function private.admin_log(uuid, text, uuid, uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Löschen: gemeinsamer Teil für «selbst löschen» und «Verwaltung leitet ein»
-- ---------------------------------------------------------------
create function private.start_account_deletion(p_uid uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_when timestamptz;
begin
  update public.profiles set deletion_requested_at = coalesce(deletion_requested_at, now())
   where id = p_uid
   returning deletion_requested_at into v_when;
  if v_when is null then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;
  insert into private.storage_trash (bucket, path)
    select 'voice', msg.audio_path
      from public.messages msg
      join public.matches m on m.id = msg.match_id
     where p_uid in (m.user_a, m.user_b) and msg.audio_path is not null
  on conflict do nothing;
  delete from public.matches where p_uid in (user_a, user_b);
  delete from public.likes where p_uid in (from_id, to_id);
  delete from public.daily_suggestions where p_uid in (user_id, suggested_id);
  delete from public.push_tokens where user_id = p_uid;
  perform private.focus_fill();
  return v_when + make_interval(days => private.cfg_int('deletion_grace_days', 30));
end $$;
revoke all on function private.start_account_deletion(uuid) from public, anon, authenticated;

create or replace function public.request_account_deletion() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  return private.start_account_deletion(v_uid);
end $$;

-- ---------------------------------------------------------------
-- Ansichten für die Verwaltung
-- ---------------------------------------------------------------
-- Kurzinfo zu einem Konto
create function private.admin_person(p_id uuid) returns jsonb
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
    'strikes', private.phone_strike_count(u.phone))
  from public.profiles p left join auth.users u on u.id = p.id
  where p.id = p_id
$$;
revoke all on function private.admin_person(uuid) from public, anon, authenticated;

-- Offene Meldungen: Minderjährig und Geld zuerst, dann wer am häufigsten gemeldet wurde, dann älteste
create function public.admin_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(x order by x.urgent desc, x.cnt desc, x.created_at)
      from (select r.id, r.reason, r.note, r.blocked, r.match_id, r.created_at,
                   (r.reason in ('underage', 'money'))::int as urgent,
                   (select count(*) from public.reports r2 where r2.reported_id = r.reported_id and r2.status = 'open') as cnt,
                   private.admin_person(r.reported_id) as reported,
                   jsonb_build_object('id', rp.id, 'first_name', rp.first_name) as reporter
              from public.reports r
              join public.profiles rp on rp.id = r.reporter_id
             where r.status = 'open'
             limit 200) x), '[]'::jsonb);
end $$;
revoke all on function public.admin_reports() from public, anon;
grant execute on function public.admin_reports() to authenticated;

-- Profil im Detail (für die Prüfung)
create function public.admin_profile(p_id uuid) returns jsonb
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
                                   from public.reports r where r.reported_id = p.id), '[]'::jsonb))
            from public.profiles p where p.id = p_id);
end $$;
revoke all on function public.admin_profile(uuid) from public, anon;
grant execute on function public.admin_profile(uuid) to authenticated;

-- Chat nur, wenn aus diesem Chat gemeldet wurde
create function public.admin_chat(p_report uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
        v_match uuid;
begin
  select match_id into v_match from public.reports where id = p_report;
  if v_match is null then return '[]'::jsonb; end if;
  perform private.admin_log(v_admin, 'read_chat', null, p_report);
  return coalesce((select jsonb_agg(jsonb_build_object(
             'sender', m.sender_id, 'type', m.type, 'body', m.body, 'hidden', m.hidden_kind,
             'duration', m.duration_s, 'flag', m.flag, 'created_at', m.created_at) order by m.created_at)
           from public.messages m where m.match_id = v_match), '[]'::jsonb);
end $$;
revoke all on function public.admin_chat(uuid) from public, anon;
grant execute on function public.admin_chat(uuid) to authenticated;

-- Suche nach Handynummer (Ziffern, ab 6) oder Vorname
create function public.admin_search(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_digits text := regexp_replace(coalesce(p_query, ''), '[^0-9]', '', 'g');
        v_text   text := btrim(coalesce(p_query, ''));
begin
  perform private.require_admin();
  if char_length(v_text) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(private.admin_person(p.id))
           from (select p.id from public.profiles p left join auth.users u on u.id = p.id
                  where (char_length(v_digits) >= 6 and u.phone like '%' || v_digits || '%')
                     or p.first_name ilike replace(replace(v_text, '%', ''), '_', '') || '%'
                  order by p.created_at desc limit 30) p), '[]'::jsonb);
end $$;
revoke all on function public.admin_search(text) from public, anon;
grant execute on function public.admin_search(text) to authenticated;

-- Fotos zur Prüfung (Grenzfälle der automatischen Prüfung)
create function public.admin_photo_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'position', ph.position, 'created_at', ph.created_at,
                                     'person', private.admin_person(ph.user_id)) order by ph.created_at)
           from public.photos ph
          where ph.moderation_status = 'pending' and ph.moderation_reason = 'review'), '[]'::jsonb);
end $$;
revoke all on function public.admin_photo_queue() from public, anon;
grant execute on function public.admin_photo_queue() to authenticated;

-- Pfade für scharfe Fotos (die Serverfunktion admin-photos macht daraus kurz gültige Links)
create function public.admin_photo_paths(p_photo_ids uuid[]) returns table (id uuid, path text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query select ph.id, ph.path_full from public.photos ph where ph.id = any(p_photo_ids[1:50]);
end $$;
revoke all on function public.admin_photo_paths(uuid[]) from public, anon;
grant execute on function public.admin_photo_paths(uuid[]) to authenticated;

-- ---------------------------------------------------------------
-- Aktionen
-- ---------------------------------------------------------------
create function public.admin_photo_decide(p_photo uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
        v_owner uuid;
begin
  update public.photos
     set moderation_status = case when p_approve then 'approved' else 'rejected' end::public.photo_status,
         moderation_reason = case when p_approve then null else 'manual' end,
         moderation_checked_at = now()
   where id = p_photo
   returning user_id into v_owner;
  if v_owner is null then raise exception 'not_found'; end if;
  perform private.admin_log(v_admin, case when p_approve then 'photo_approve' else 'photo_reject' end, v_owner, null, p_photo::text);
end $$;
revoke all on function public.admin_photo_decide(uuid, boolean) from public, anon;
grant execute on function public.admin_photo_decide(uuid, boolean) to authenticated;

-- Konto: pause, unpause, ban, unban, delete
create function public.admin_set_status(p_user uuid, p_action text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  if p_user = v_admin then raise exception 'not_self'; end if;
  case p_action
    when 'pause'   then update public.profiles set review_paused_at = coalesce(review_paused_at, now()) where id = p_user;
    when 'unpause' then update public.profiles set review_paused_at = null where id = p_user;
    when 'ban'     then update public.profiles set account_status = 'banned' where id = p_user;
    when 'unban'   then update public.profiles set account_status = 'active' where id = p_user;
    when 'delete'  then perform private.start_account_deletion(p_user);
    else raise exception 'invalid_action';
  end case;
  perform private.admin_log(v_admin, p_action, p_user, null, p_note);
  return private.admin_person(p_user);
end $$;
revoke all on function public.admin_set_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_status(uuid, text, text) to authenticated;

-- Meldung erledigen: dismiss (kein Verstoss), pause, ban. Bei pause/ban gelten alle offenen Meldungen zur Person als geprüft.
create function public.admin_resolve_report(p_report uuid, p_action text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
        v_user  uuid;
begin
  select reported_id into v_user from public.reports where id = p_report and status = 'open';
  if v_user is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.reports set status = 'dismissed' where id = p_report;
  elsif p_action in ('pause', 'ban') then
    perform public.admin_set_status(v_user, p_action, p_note);
    update public.reports set status = 'reviewed' where reported_id = v_user and status = 'open';
  else
    raise exception 'invalid_action';
  end if;
  perform private.admin_log(v_admin, 'report_' || p_action, v_user, p_report, p_note);
end $$;
revoke all on function public.admin_resolve_report(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_report(uuid, text, text) to authenticated;

create function public.admin_actions_log(p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('action', a.action, 'created_at', a.created_at, 'note', a.note,
                                     'target', a.target_id, 'target_name', p.first_name, 'report', a.report_id) order by a.id desc)
           from (select * from private.admin_actions order by id desc limit greatest(1, least(p_limit, 500))) a
           left join public.profiles p on p.id = a.target_id), '[]'::jsonb);
end $$;
revoke all on function public.admin_actions_log(integer) from public, anon;
grant execute on function public.admin_actions_log(integer) to authenticated;
