-- Etappe 5b.6: Sicherheits-Fixes
-- 1. Tazkiya-Testnummern: für App und Fremde unsichtbar; gelten nur für Einladungen von Testkonten.
-- 2. SMS an Bürgende nur in Länder mit freigegebener Vorwahl; Notbremse: höchstens N SMS pro Tag insgesamt.

-- ---------------------------------------------------------------
-- 1. Einstellungen: interne Werte nicht lesbar
-- ---------------------------------------------------------------
drop policy "Einstellungen lesen" on public.app_config;
create policy "Einstellungen lesen" on public.app_config
  for select to anon, authenticated
  using (key not in ('tester_phones', 'tazkiya_test_phones', 'tazkiya_sms_prefixes', 'tazkiya_sms_daily_cap'));

-- Gehört die Einladung einem Testkonto? (profiles.is_tester, aus tester_phones)
create function private.tazkiya_test_allowed(p_token text, p_phone text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.tazkiya_is_test_phone(p_phone)
     and exists (select 1
                   from public.endorsement_invites i
                   join public.profiles p on p.id = i.user_id and p.is_tester
                  where i.token_hash = private.token_hash(p_token))
$$;
revoke all on function private.tazkiya_test_allowed(text, text) from public, anon, authenticated;

-- Ohne Vonage-Anfrage (= Testcode) nur speichern, wenn das erlaubt ist
create or replace function public.tazkiya_save_verification(p_token text, p_phone text, p_request_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_request_id is null and not private.tazkiya_test_allowed(p_token, p_phone) then
    raise exception 'verification_invalid' using errcode = 'check_violation';
  end if;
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

-- ---------------------------------------------------------------
-- 2. Erlaubte Vorwahlen (wie die Länderliste der App) und Tagesgrenze
-- ---------------------------------------------------------------
insert into public.app_config (key, value) values
  ('tazkiya_sms_prefixes', '["41","49","43","33","39","31","32","44","46","45","47","34","90","971","966","974","965","973","968","20","212","213","216","383","387","389","355","92","91","880","62","60","65","1"]'),
  ('tazkiya_sms_daily_cap', '200')
on conflict (key) do nothing;

-- Vor dem Versand: 'test' (kein SMS) oder 'sms'; sonst Fehler country_not_supported / sms_paused
create function public.tazkiya_sms_check(p_token text, p_phone text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_digits text := regexp_replace(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '^00', '');
  v_cap integer := private.cfg_int('tazkiya_sms_daily_cap', 200);
begin
  if private.tazkiya_test_allowed(p_token, v_digits) then
    return 'test';
  end if;
  if not exists (select 1 from public.app_config c, jsonb_array_elements_text(c.value) p(prefix)
                  where c.key = 'tazkiya_sms_prefixes' and v_digits like p.prefix || '%') then
    raise exception 'country_not_supported' using errcode = 'check_violation';
  end if;
  if (select count(*) from private.tazkiya_verifications
       where request_id is not null and created_at > now() - interval '24 hours') >= v_cap then
    raise exception 'sms_paused' using errcode = 'check_violation';
  end if;
  return 'sms';
end $$;
revoke all on function public.tazkiya_sms_check(text, text) from public, anon, authenticated;
grant execute on function public.tazkiya_sms_check(text, text) to service_role;
