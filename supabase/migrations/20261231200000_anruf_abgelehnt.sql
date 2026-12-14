-- Klingeln bei geschlossener App (iPhone-Anrufanzeige): Lehnt die angerufene Person auf dem
-- Sperrbildschirm ab, meldet Stream das dem Anrufer. Der Anrufer trägt dann «abgelehnt» ein
-- (nur bei eigenem, noch klingelndem Anruf; betrifft nur das eigene Anruf-Protokoll).
create function public.call_declined(p_call uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
begin
  update public.calls set status = 'declined', ended_at = now()
   where id = p_call and caller_id = v_uid and status = 'ringing';
end $$;
revoke all on function public.call_declined(uuid) from public, anon;
grant execute on function public.call_declined(uuid) to authenticated;
