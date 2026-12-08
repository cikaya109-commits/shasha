-- Etappe 5b.2: Telefon-Bestätigung der Bürgenden (Serverfunktion «tazkiya», SMS über Vonage Verify)
-- Ablauf: Webseite prüft zuerst alle Angaben (ohne zu speichern) → erst dann SMS-Code →
-- mit richtigem Code wird die Empfehlung gespeichert. Ein Code gilt nur für diesen Link
-- und diese Nummer, 10 Minuten, höchstens 5 Versuche.
-- Testnummern (app_config 'tazkiya_test_phones') bekommen keine SMS; ihr Code ist 123456.
-- Vor dem Start leeren.

insert into public.app_config (key, value) values
  ('tazkiya_test_phones', '["41790000101", "41790000102", "41790000103"]');

create table private.tazkiya_verifications (
  id          uuid primary key default gen_random_uuid(),
  invite_id   uuid not null references public.endorsement_invites (id) on delete cascade,
  phone_hash  text not null,
  request_id  text,                      -- Vonage; null = Testnummer
  attempts    smallint not null default 0,
  used        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index tazkiya_verifications_invite_idx on private.tazkiya_verifications (invite_id, created_at desc);
revoke all on private.tazkiya_verifications from public, anon, authenticated;

-- Prüfen ohne zu speichern: gleiche Regeln wie redeem_endorsement (p_dry_run)
drop function public.redeem_endorsement(text, text, text, text, public.endorsement_relation, integer, text, boolean);

create function public.redeem_endorsement(p_token text, p_phone text, p_first_name text, p_last_name text,
                                          p_relation public.endorsement_relation, p_years integer,
                                          p_text text, p_not_family boolean, p_dry_run boolean default false)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_inv   public.endorsement_invites;
  v_hash  text := private.phone_hash(p_phone);
  v_first text := btrim(private.clean_text(coalesce(p_first_name, '')));
  v_last  text := btrim(private.clean_text(coalesce(p_last_name, '')));
  v_text  text := btrim(private.clean_text(coalesce(p_text, '')));
  v_name  text;
  v_max   integer := coalesce((select (value #>> '{}')::integer from public.app_config where key = 'tazkiya_max_per_phone'), 5);
  v_id    uuid;
begin
  select * into v_inv from public.endorsement_invites where token_hash = private.token_hash(p_token) for update;
  if v_inv.id is null or v_inv.status <> 'sent'
     or not exists (select 1 from public.profiles where id = v_inv.user_id and account_status = 'active') then
    raise exception 'invalid_invite' using errcode = 'check_violation';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'invite_expired' using errcode = 'check_violation';
  end if;
  if coalesce(p_not_family, false) is not true then
    raise exception 'family_not_allowed' using errcode = 'check_violation';
  end if;
  if v_hash is null then
    raise exception 'invalid_phone' using errcode = 'check_violation';
  end if;
  if v_hash = private.phone_hash((select phone from auth.users where id = v_inv.user_id)) then
    raise exception 'own_phone' using errcode = 'check_violation';
  end if;
  if p_relation is null then
    raise exception 'invalid_relation' using errcode = 'check_violation';
  end if;
  if p_years is null or p_years not between 1 and 60 then
    raise exception 'invalid_years' using errcode = 'check_violation';
  end if;
  if char_length(v_first) not between 1 and 30 or char_length(v_last) not between 1 and 40
     or v_first ~ '[0-9@/]' or v_last ~ '[0-9@/]' then
    raise exception 'invalid_name' using errcode = 'check_violation';
  end if;
  if char_length(v_text) not between 20 and 400 then
    raise exception 'invalid_text' using errcode = 'check_violation';
  end if;
  if private.contact_kind(v_text) is not null then
    raise exception 'contact_not_allowed' using errcode = 'check_violation';
  end if;
  if private.text_flag(v_text, false) is not null or private.text_flag(v_first || ' ' || v_last, false) is not null then
    raise exception 'text_not_allowed' using errcode = 'check_violation';
  end if;
  perform pg_advisory_xact_lock(hashtext('tazkiya-phone:' || v_hash));
  if exists (select 1 from public.endorsements where user_id = v_inv.user_id and endorser_phone_hash = v_hash) then
    raise exception 'already_endorsed' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.endorsements where endorser_phone_hash = v_hash) >= v_max then
    raise exception 'phone_limit' using errcode = 'check_violation';
  end if;
  if coalesce(p_dry_run, false) then
    return null;
  end if;

  v_name := v_first || ' ' || upper(left(v_last, 1)) || '.';
  insert into public.endorsements (user_id, invite_id, endorser_phone_hash, endorser_name, relation, years_known, text)
  values (v_inv.user_id, v_inv.id, v_hash, v_name, p_relation, p_years, v_text)
  returning id into v_id;
  update public.endorsement_invites set status = 'used' where id = v_inv.id;
  return v_id;
end $$;
revoke all on function public.redeem_endorsement(text, text, text, text, public.endorsement_relation, integer, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.redeem_endorsement(text, text, text, text, public.endorsement_relation, integer, text, boolean, boolean) to service_role;

-- Ist das eine Testnummer? (ohne SMS, Code 123456)
create function public.tazkiya_is_test_phone(p_phone text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (value ? regexp_replace(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '^00', ''))
                     from public.app_config where key = 'tazkiya_test_phones'), false)
$$;

-- Code verschickt: festhalten, für welchen Link und welche Nummer. Gibt die ID für die Webseite zurück.
create function public.tazkiya_save_verification(p_token text, p_phone text, p_request_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into private.tazkiya_verifications (invite_id, phone_hash, request_id)
  select i.id, private.phone_hash(p_phone), p_request_id
    from public.endorsement_invites i
   where i.token_hash = private.token_hash(p_token) and i.status = 'sent'
  returning id into v_id;
  if v_id is null then
    raise exception 'invalid_invite' using errcode = 'check_violation';
  end if;
  return v_id;
end $$;

-- Code-Eingabe: passt die Bestätigung zu Link und Nummer, noch gültig, noch Versuche übrig?
-- Zählt einen Versuch und gibt die Vonage-Anfrage zurück (null bei Testnummern).
create function public.tazkiya_use_verification(p_id uuid, p_token text, p_phone text)
returns table (request_id text, is_test boolean)
language plpgsql security definer set search_path = '' as $$
declare v private.tazkiya_verifications;
begin
  select * into v from private.tazkiya_verifications
   where id = p_id for update;
  if v.id is null or v.used
     or v.phone_hash is distinct from private.phone_hash(p_phone)
     or v.invite_id is distinct from (select i.id from public.endorsement_invites i where i.token_hash = private.token_hash(p_token)) then
    raise exception 'verification_invalid' using errcode = 'check_violation';
  end if;
  if v.created_at < now() - interval '10 minutes' then
    raise exception 'code_expired' using errcode = 'check_violation';
  end if;
  if v.attempts >= 5 then
    raise exception 'too_many_attempts' using errcode = 'check_violation';
  end if;
  update private.tazkiya_verifications set attempts = attempts + 1 where id = p_id;
  return query select v.request_id, v.request_id is null;
end $$;

create function public.tazkiya_finish_verification(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update private.tazkiya_verifications set used = true where id = p_id;
$$;

revoke all on function public.tazkiya_is_test_phone(text) from public, anon, authenticated;
revoke all on function public.tazkiya_save_verification(text, text, text) from public, anon, authenticated;
revoke all on function public.tazkiya_use_verification(uuid, text, text) from public, anon, authenticated;
revoke all on function public.tazkiya_finish_verification(uuid) from public, anon, authenticated;
grant execute on function public.tazkiya_is_test_phone(text) to service_role;
grant execute on function public.tazkiya_save_verification(text, text, text) to service_role;
grant execute on function public.tazkiya_use_verification(uuid, text, text) to service_role;
grant execute on function public.tazkiya_finish_verification(uuid) to service_role;
