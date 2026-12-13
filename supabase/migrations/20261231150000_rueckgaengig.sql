-- Gold: «Rückgängig» – den zuletzt übersprungenen Vorschlag von heute zurückholen.
-- Nur das Überspringen wird zurückgenommen (die Karte erscheint wieder im heutigen Stapel).
-- Nur mit Gold, nur heutige Vorschläge, nur der letzte, nur solange beide sichtbar sind.
create function public.undo_last_skip()
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
  v_to  uuid;
begin
  if not coalesce((select p.is_gold from public.profiles p where p.id = v_uid), false) then
    raise exception 'gold_required' using errcode = 'insufficient_privilege';
  end if;

  select l.to_id into v_to
    from public.likes l
    join public.daily_suggestions ds
      on ds.user_id = v_uid and ds.suggested_id = l.to_id
     and ds.day = private.local_day(v_uid) and l.created_at >= ds.created_at
   where l.from_id = v_uid
   order by l.created_at desc
   limit 1
   for update of l;

  -- Der letzte Schritt muss ein Überspringen sein (Interesse wird nicht zurückgenommen)
  if v_to is null
     or (select l.action from public.likes l where l.from_id = v_uid and l.to_id = v_to) <> 'pass'
     or not private.visible_pair(v_uid, v_to) then
    raise exception 'nothing_to_undo' using errcode = 'check_violation';
  end if;

  delete from public.likes where from_id = v_uid and to_id = v_to and action = 'pass';
  return v_to;
end $$;
revoke all on function public.undo_last_skip() from public, anon;
grant execute on function public.undo_last_skip() to authenticated;
