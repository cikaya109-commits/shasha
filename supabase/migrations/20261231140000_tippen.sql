-- Tipp-Anzeige im Chat («… schreibt»): nur ein kurzes Signal über Supabase Realtime
-- (Broadcast, privater Kanal «typing:<match-id>»). Nichts wird gespeichert, kein Text.
-- Nur die zwei Personen eines aktiven Matches dürfen senden und empfangen
-- (dieselbe Regel wie beim Lesen von Nachrichten). Wali, Fremde, beendete oder
-- wartende Matches, Blockierte: nichts.

create function private.typing_allowed(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_topic ~ '^typing:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.chat_partner(substr(p_topic, 8)::uuid, (select auth.uid())) is not null
    else false
  end
$$;
revoke all on function private.typing_allowed(text) from public, anon;
grant execute on function private.typing_allowed(text) to authenticated;

create policy "Tippen: im eigenen Chat empfangen" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and private.typing_allowed((select realtime.topic())));

create policy "Tippen: im eigenen Chat senden" on realtime.messages
  for insert to authenticated
  with check (realtime.messages.extension = 'broadcast' and private.typing_allowed((select realtime.topic())));
