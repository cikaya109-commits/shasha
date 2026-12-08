-- Sicherheits-Check Etappe 5, Punkte 1 und 2
-- 1: Ungeprüfte Fotos werden jede Stunde automatisch nachgeprüft (falls Sightengine
--    vorher nicht erreichbar oder das Tageskontingent aufgebraucht war).
-- 2: Automatische Pause: Es zählen nur Meldungen von Personen, die
--    - selbst aktiv und nicht in Prüfung sind und
--    - entweder seit mindestens 7 Tagen ein Konto haben oder echten Kontakt mit der
--      gemeldeten Person hatten (Match, oder die gemeldete Person zeigte ihnen Interesse).
--    So können frisch angelegte Konten niemanden gezielt pausieren lassen.

-- ---------------------------------------------------------------
-- 1: Stündliche Nachprüfung
-- ---------------------------------------------------------------
create extension if not exists pg_cron;

-- Eigenes Passwort für den Aufruf (im Vault, nie im Code) und Prüffunktion für die Serverfunktion
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'photo_recheck_secret', 'Passwort Zeitplan → Serverfunktion photos (Nachprüfung)');
select vault.create_secret('https://ftqwvcghdjifdwbmqxvb.supabase.co/functions/v1/photos?action=recheck', 'photo_recheck_url', 'Adresse der Nachprüfung');

create function public.photo_recheck_valid(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'photo_recheck_secret' and decrypted_secret = p_secret);
$$;
revoke all on function public.photo_recheck_valid(text) from public, anon, authenticated;
grant execute on function public.photo_recheck_valid(text) to service_role;

-- Ruft die Nachprüfung nur auf, wenn es etwas nachzuprüfen gibt (spart Kontingent und Aufrufe)
create function private.photo_recheck_tick() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.photos
                  where moderation_status = 'pending'
                    and (moderation_reason is null or moderation_reason = 'unchecked')
                    and check_attempts < 5) then
    return false;
  end if;
  perform net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'photo_recheck_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'photo_recheck_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  return true;
end $$;
revoke all on function private.photo_recheck_tick() from public, anon, authenticated;

select cron.schedule('photo-recheck', '17 * * * *', 'select private.photo_recheck_tick()');

-- ---------------------------------------------------------------
-- 2: Welche Meldungen für die automatische Pause zählen
-- ---------------------------------------------------------------
create or replace function private.check_report_pause() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer := coalesce((select (value #>> '{}')::integer from public.app_config where key = 'report_pause_threshold'), 3);
  v_count integer;
begin
  select count(distinct r.reporter_id) into v_count
    from public.reports r
    join public.profiles p on p.id = r.reporter_id
   where r.reported_id = new.reported_id
     and r.status <> 'dismissed'
     and p.account_status = 'active'
     and p.review_paused_at is null
     and (p.created_at <= now() - interval '7 days'
          or exists (select 1 from public.matches m
                      where m.user_a = least(r.reporter_id, r.reported_id)
                        and m.user_b = greatest(r.reporter_id, r.reported_id))
          or exists (select 1 from public.likes l
                      where l.from_id = r.reported_id and l.to_id = r.reporter_id and l.action = 'interest'));
  if v_count >= v_limit then
    update public.profiles set review_paused_at = now()
     where id = new.reported_id and review_paused_at is null;
  end if;
  return new;
end $$;
