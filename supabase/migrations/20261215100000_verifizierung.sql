-- Etappe 5.5: Ausweis + Selfie mit Veriff (freiwillig, Abzeichen «Ausweis geprüft»)
-- * Gespeichert wird nur der Stand der Prüfung – nie Ausweisnummer, Ausweisbild oder Selfie
--   (die bleiben bei Veriff in Irland und werden dort nach 3 Monaten gelöscht).
-- * Bestanden + Geburtsdatum und Geschlecht passen zum Profil → verified_level 1 (Abzeichen sofort, A1).
--   Danach vergleicht die Moderation das Veriff-Selfie mit dem Hauptfoto (photo_check). Passt es nicht → Abzeichen weg.
--   Wechselt das Hauptfoto, steht das Profil wieder auf der Vergleichsliste (main_photo_id ≠ aktuelles Hauptfoto).
-- * Höchstens 3 Prüfungen (Entscheide) pro Person in 30 Tagen; abgebrochene zählen nicht.
-- * Alles schreibt nur der Server (Funktion «veriff» mit service_role).

comment on column public.profiles.verified_level is '0 = nur Telefon, 1 = Ausweis + Selfie geprüft (Veriff), 2–3 frei für später (z. B. Niqab-Termin)';

create table public.verifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  type          text not null default 'id_selfie' check (type in ('id_selfie', 'niqab')),
  provider_ref  text unique,                          -- Veriff-Sitzung
  status        text not null default 'started'
                check (status in ('started', 'submitted', 'approved', 'declined', 'resubmission',
                                  'expired', 'abandoned', 'review', 'mismatch')),
  reason        text check (reason in ('birthdate', 'gender', 'no_birthdate', 'photo')),
  decision_code integer,
  main_photo_id uuid,                                 -- Hauptfoto zum Zeitpunkt des Vergleichs
  photo_check   text check (photo_check in ('pending', 'ok', 'failed')),
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  updated_at    timestamptz not null default now()
);
create index verifications_user_idx on public.verifications (user_id, created_at desc);
create index verifications_photo_check_idx on public.verifications (photo_check) where photo_check = 'pending';

alter table public.verifications enable row level security;
create policy "eigene Prüfungen lesen" on public.verifications
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.verifications from anon, authenticated;
grant select (id, type, status, reason, created_at, decided_at) on public.verifications to authenticated;

-- Entscheide (kosten Geld) der letzten 30 Tage
create function private.verify_decisions_30d(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.verifications
   where user_id = p_user and type = 'id_selfie'
     and status in ('approved', 'declined', 'resubmission', 'mismatch', 'review', 'submitted')
     and created_at > now() - interval '30 days';
$$;
revoke all on function private.verify_decisions_30d(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Prüfung starten (nur Server): darf diese Person? Gibt 'ok' zurück oder einen Fehler.
-- ---------------------------------------------------------------
create function public.verify_can_start(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_user;
  if not found or p.account_status <> 'active' then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if not public.profile_is_complete(p) then
    raise exception 'profile_incomplete' using errcode = 'check_violation';
  end if;
  if p.verified_level >= 1 then
    raise exception 'already_verified' using errcode = 'check_violation';
  end if;
  if private.verify_decisions_30d(p_user) >= 3 then
    raise exception 'too_many_attempts' using errcode = 'check_violation';
  end if;
  -- Schutz gegen sehr viele angefangene Sitzungen (kosten nichts, belasten aber Veriff)
  if not public.rate_limit_hit(p_user, 'verify_start', 10, 86400) then
    raise exception 'rate_limited' using errcode = 'check_violation';
  end if;
  return 'ok';
end $$;

create function public.verify_session_created(p_user uuid, p_ref text) returns void
language sql security definer set search_path = '' as $$
  insert into public.verifications (user_id, provider_ref) values (p_user, p_ref);
$$;

-- ---------------------------------------------------------------
-- Meldung von Veriff (nur Server). p_status: Veriff-Wort; Geburtsdatum/Geschlecht vom Ausweis.
-- Gibt den neuen Stand zurück (unbekannte Sitzung: 'unknown').
-- ---------------------------------------------------------------
create function public.verify_update(p_ref text, p_status text, p_code integer default null,
                                     p_birthdate date default null, p_gender text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v public.verifications;
  p public.profiles;
  s text;
  r text;
  v_main uuid;
begin
  select * into v from public.verifications where provider_ref = p_ref for update;
  if not found then return 'unknown'; end if;
  -- Endgültige Entscheide nicht mehr überschreiben (doppelte oder späte Meldungen)
  if v.status in ('approved', 'declined', 'mismatch', 'expired', 'abandoned') then return v.status; end if;

  s := case p_status
         when 'started' then 'started'
         when 'submitted' then 'submitted'
         when 'approved' then 'approved'
         when 'declined' then 'declined'
         when 'resubmission_requested' then 'resubmission'
         when 'expired' then 'expired'
         when 'abandoned' then 'abandoned'
         when 'review' then 'review'
         else null end;
  if s is null then return v.status; end if;
  -- ein «started» nach «submitted» o. ä. ignorieren
  if s = 'started' and v.status <> 'started' then return v.status; end if;

  if s = 'approved' then
    select * into p from public.profiles where id = v.user_id;
    if p_birthdate is null then r := 'no_birthdate';
    elsif p_birthdate <> p.birthdate then r := 'birthdate';
    elsif p_gender is not null and upper(p_gender) in ('M', 'F')
          and (case upper(p_gender) when 'M' then 'male' else 'female' end) <> p.gender::text then r := 'gender';
    end if;
    if r is not null then s := 'mismatch'; end if;
  end if;

  if s = 'approved' then
    select ph.id into v_main from public.photos ph where ph.user_id = v.user_id and ph.position = 0;
    update public.profiles set verified_level = greatest(verified_level, 1) where id = v.user_id;
  end if;

  update public.verifications
     set status = s, reason = r, decision_code = coalesce(p_code, decision_code),
         decided_at = case when s in ('approved', 'declined', 'resubmission', 'mismatch') then now() else decided_at end,
         main_photo_id = case when s = 'approved' then v_main else main_photo_id end,
         photo_check = case when s = 'approved' then 'pending' else photo_check end,
         updated_at = now()
   where id = v.id;
  return s;
end $$;

-- ---------------------------------------------------------------
-- Moderation: Veriff-Selfie mit Hauptfoto verglichen (Admin-Seite folgt in Etappe 7)
-- ---------------------------------------------------------------
create function public.verify_photo_result(p_user uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.verifications;
begin
  select * into v from public.verifications
   where user_id = p_user and status = 'approved' order by decided_at desc limit 1 for update;
  if not found then raise exception 'not_available' using errcode = 'check_violation'; end if;
  update public.verifications
     set photo_check = case when p_ok then 'ok' else 'failed' end,
         reason = case when p_ok then reason else 'photo' end,
         main_photo_id = (select ph.id from public.photos ph where ph.user_id = p_user and ph.position = 0),
         updated_at = now()
   where id = v.id;
  if not p_ok then
    update public.profiles set verified_level = 0 where id = p_user and verified_level = 1;
  end if;
end $$;

-- Vergleichsliste: neu bestanden oder Hauptfoto seit dem Vergleich gewechselt
create view private.verify_photo_queue as
  select v.user_id, v.provider_ref, v.decided_at, v.photo_check,
         v.main_photo_id as checked_photo, ph.id as current_photo
    from public.verifications v
    join public.profiles p on p.id = v.user_id and p.verified_level >= 1
    left join public.photos ph on ph.user_id = v.user_id and ph.position = 0
   where v.status = 'approved'
     and v.id = (select v2.id from public.verifications v2
                  where v2.user_id = v.user_id and v2.status = 'approved' order by v2.decided_at desc limit 1)
     and (v.photo_check = 'pending' or v.main_photo_id is distinct from ph.id);
revoke all on private.verify_photo_queue from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Für die App: eigener Stand
-- ---------------------------------------------------------------
create function public.get_my_verification()
returns table (verified boolean, status text, reason text, attempts_left integer, last_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = 'insufficient_privilege'; end if;
  return query
    select p.verified_level >= 1,
           v.status, v.reason,
           greatest(0, 3 - private.verify_decisions_30d(v_uid)),
           v.created_at
      from public.profiles p
      left join lateral (select * from public.verifications x
                          where x.user_id = p.id and x.type = 'id_selfie'
                          order by x.created_at desc limit 1) v on true
     where p.id = v_uid;
end $$;

revoke all on function public.verify_can_start(uuid) from public, anon, authenticated;
revoke all on function public.verify_session_created(uuid, text) from public, anon, authenticated;
revoke all on function public.verify_update(text, text, integer, date, text) from public, anon, authenticated;
revoke all on function public.verify_photo_result(uuid, boolean) from public, anon, authenticated;
revoke all on function public.get_my_verification() from public, anon;
grant execute on function public.verify_can_start(uuid) to service_role;
grant execute on function public.verify_session_created(uuid, text) to service_role;
grant execute on function public.verify_update(text, text, integer, date, text) to service_role;
grant execute on function public.verify_photo_result(uuid, boolean) to service_role;
grant execute on function public.get_my_verification() to authenticated;
