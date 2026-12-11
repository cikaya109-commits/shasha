-- Echte Anmelde-SMS über Vonage: Supabase Auth ruft die Serverfunktion «sms-hook» auf.
-- Bevor eine SMS etwas kostet, prüft die Datenbank: erlaubtes Land, Nummer nicht dauerhaft gesperrt,
-- höchstens N SMS pro Nummer und Stunde, Notbremse für alle zusammen pro Tag.
insert into public.app_config (key, value) values
  -- wie Tazkiya, aber ohne +1 (USA/Kanada brauchen eine eigene Vonage-Nummer statt Absender «shayra»)
  ('sms_login_prefixes', '["41","49","43","33","39","31","32","44","46","45","47","34","90","971","966","974","965","973","968","20","212","213","216","383","387","389","355","92","91","880","62","60","65"]'),
  ('sms_login_daily_cap', '300'),
  ('sms_login_per_hour', '5');

drop policy "Einstellungen lesen" on public.app_config;
create policy "Einstellungen lesen" on public.app_config
  for select to anon, authenticated
  using (key not in ('tester_phones', 'tazkiya_test_phones', 'tazkiya_sms_prefixes', 'tazkiya_sms_daily_cap', 'verify_daily_cap',
                     'sms_login_prefixes', 'sms_login_daily_cap', 'sms_login_per_hour'));

-- Nur ein Fingerabdruck der Nummer, 2 Tage aufbewahrt
create table private.sms_login_log (
  id         bigint generated always as identity primary key,
  phone_hash text not null,
  created_at timestamptz not null default now()
);
create index sms_login_log_phone on private.sms_login_log (phone_hash, created_at);
create index sms_login_log_time on private.sms_login_log (created_at);
revoke all on private.sms_login_log from public, anon, authenticated;

-- Antwort: ok | country | banned | per_number | daily_cap | invalid. Bei «ok» wird der Versand gezählt.
create function public.sms_login_check(p_phone text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_hash   text;
begin
  if v_digits like '00%' then v_digits := substr(v_digits, 3); end if;
  if v_digits !~ '^[1-9][0-9]{6,14}$' then return 'invalid'; end if;
  if not exists (select 1 from public.app_config c, jsonb_array_elements_text(c.value) p(prefix)
                  where c.key = 'sms_login_prefixes' and v_digits like p.prefix || '%') then
    return 'country';
  end if;
  if private.phone_strike_count(v_digits) >= 2 then return 'banned'; end if;
  v_hash := private.phone_hash(v_digits);
  -- alles nacheinander, damit zwei gleichzeitige Anfragen die Grenzen nicht überspringen
  perform pg_advisory_xact_lock(hashtext('sms_login_check'));
  delete from private.sms_login_log where created_at < now() - interval '2 days';
  if (select count(*) from private.sms_login_log where phone_hash = v_hash and created_at > now() - interval '1 hour')
     >= private.cfg_int('sms_login_per_hour', 5) then
    return 'per_number';
  end if;
  if (select count(*) from private.sms_login_log where created_at > now() - interval '1 day')
     >= private.cfg_int('sms_login_daily_cap', 300) then
    return 'daily_cap';
  end if;
  insert into private.sms_login_log (phone_hash) values (v_hash);
  return 'ok';
end $$;
revoke all on function public.sms_login_check(text) from public, anon, authenticated;
grant execute on function public.sms_login_check(text) to service_role;

-- Versand misslungen (Vonage-Fehler): nicht gegen die Grenzen zählen
create function public.sms_login_undo(p_phone text) returns void
language sql volatile security definer set search_path = '' as $$
  delete from private.sms_login_log
   where id = (select max(id) from private.sms_login_log where phone_hash = private.phone_hash(p_phone))
$$;
revoke all on function public.sms_login_undo(text) from public, anon, authenticated;
grant execute on function public.sms_login_undo(text) to service_role;
