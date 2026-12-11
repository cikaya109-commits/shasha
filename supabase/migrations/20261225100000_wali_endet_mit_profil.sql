-- Wer ein eigenes Heiratsprofil anlegt, ist nicht mehr Wali: seine Verbindungen enden sofort,
-- offene Einladungen anderer bleiben unberührt (er hat keine).
create function private.end_guardian_on_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.guardians set status = 'removed', removed_at = now()
   where guardian_id = new.id and status = 'active';
  return new;
end $$;
revoke all on function private.end_guardian_on_profile() from public, anon, authenticated;

create trigger profiles_end_guardian after insert on public.profiles
  for each row execute function private.end_guardian_on_profile();
