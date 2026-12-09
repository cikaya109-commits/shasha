-- Etappe 5.5.4: Sicherheits-Check Verifizierung
-- 1) Ein Ausweis verifiziert nur ein Konto: unumkehrbarer Fingerabdruck (HMAC mit geheimem Schlüssel
--    im Vault) aus Land + Ausweisnummer. Die Nummer selbst wird nie gespeichert.
-- 2) Notbremse: höchstens verify_daily_cap (50) neue Prüfungen in 24 Stunden für alle zusammen.

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'doc_hash_key', 'Schlüssel für Ausweis-Fingerabdrücke (Verifizierung)');

create function private.doc_hash(p_country text, p_number text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_num text := upper(regexp_replace(coalesce(p_number, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if length(v_num) < 4 then return null; end if;
  return encode(extensions.hmac(upper(coalesce(p_country, '')) || ':' || v_num,
                (select decrypted_secret from vault.decrypted_secrets where name = 'doc_hash_key'), 'sha256'), 'hex');
end $$;
revoke all on function private.doc_hash(text, text) from public, anon, authenticated;

alter table public.verifications add column doc_hash text;
comment on column public.verifications.doc_hash is 'Fingerabdruck von Land + Ausweisnummer (nicht umkehrbar), nur bei bestandener Prüfung';
create index verifications_doc_hash_idx on public.verifications (doc_hash) where doc_hash is not null;
alter table public.verifications drop constraint verifications_reason_check;
alter table public.verifications add constraint verifications_reason_check
  check (reason in ('birthdate', 'gender', 'no_birthdate', 'photo', 'duplicate'));

insert into public.app_config (key, value) values ('verify_daily_cap', '50');
drop policy "Einstellungen lesen" on public.app_config;
create policy "Einstellungen lesen" on public.app_config
  for select to anon, authenticated
  using (key not in ('tester_phones', 'tazkiya_test_phones', 'tazkiya_sms_prefixes', 'tazkiya_sms_daily_cap', 'verify_daily_cap'));

create or replace function public.verify_can_start(p_user uuid) returns text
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
  -- Notbremse für die Kosten: höchstens N neue Prüfungen pro Tag für alle zusammen
  if (select count(*) from public.verifications where created_at > now() - interval '24 hours')
     >= private.cfg_int('verify_daily_cap', 50) then
    raise exception 'verify_paused' using errcode = 'check_violation';
  end if;
  -- Schutz gegen sehr viele angefangene Sitzungen (kosten nichts, belasten aber Veriff)
  if not public.rate_limit_hit(p_user, 'verify_start', 10, 86400) then
    raise exception 'rate_limited' using errcode = 'check_violation';
  end if;
  return 'ok';
end $$;

drop function public.verify_update(text, text, integer, date, text);
create function public.verify_update(p_ref text, p_status text, p_code integer default null,
                                     p_birthdate date default null, p_gender text default null,
                                     p_doc_country text default null, p_doc_number text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v public.verifications;
  p public.profiles;
  s text;
  r text;
  v_main uuid;
  v_doc  text := private.doc_hash(p_doc_country, p_doc_number);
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
    -- derselbe Ausweis schon bei einem anderen Konto?
    if r is null and v_doc is not null and exists (
         select 1 from public.verifications o
          where o.doc_hash = v_doc and o.user_id <> v.user_id and o.status = 'approved') then
      r := 'duplicate';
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
         doc_hash = case when s = 'approved' then v_doc else doc_hash end,
         updated_at = now()
   where id = v.id;
  return s;
end $$;
revoke all on function public.verify_update(text, text, integer, date, text, text, text) from public, anon, authenticated;
grant execute on function public.verify_update(text, text, integer, date, text, text, text) to service_role;
