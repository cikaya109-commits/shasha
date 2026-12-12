-- Einmal nachschauen für Fotos, die schon vor dieser Änderung da waren
alter table public.photos add column face_checked_at timestamptz;
grant update (face_checked_at) on public.photos to service_role;

-- Stündliche Nachprüfung läuft auch, wenn noch Fotos ohne Gesichtslage da sind
create or replace function private.photo_recheck_tick() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.photos
                  where moderation_status = 'pending'
                    and (moderation_reason is null or moderation_reason = 'unchecked')
                    and check_attempts < 5)
     and not exists (select 1 from public.photos
                      where moderation_status = 'approved' and face_checked_at is null) then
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
