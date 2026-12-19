-- Vertrauens-Bonus bei den Vorschlägen (von der Gründerin freigegeben, 19.12.2026):
-- verifizierte Profile bekommen +10 Punkte (Werte-Match 0–100 bleibt das Wichtigste, Zufall 0–20, neu +10).
-- Kein Bonus für Gold oder Käufe. In app_config «verified_bonus» änderbar (0 = aus).

insert into public.app_config (key, value) values ('verified_bonus', '10'::jsonb)
on conflict (key) do nothing;

create or replace function private.fill_suggestions(p_uid uuid, p_stack text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v       public.profiles;
  v_day   date := private.local_day(p_uid);
  v_limit integer;
  v_have  integer;
  v_bonus integer := greatest(private.cfg_int('verified_bonus', 10), 0);
begin
  -- gleichzeitige Aufrufe derselben Person nacheinander abarbeiten
  perform pg_advisory_xact_lock(hashtextextended('daily:' || p_uid::text, 0));

  select * into v from public.profiles p where p.id = p_uid;
  select (value #>> '{}')::integer into v_limit from public.app_config
   where key = case
     when p_stack = 'filter'  then case when v.is_gold then 'daily_gold' else 'daily_free' end
     else case when v.is_gold then 'daily_outside_gold' else 'daily_outside_free' end end;

  -- Unbewertete Vorschläge, die nicht mehr sichtbar sind (pausiert, blockiert …), entfernen
  delete from public.daily_suggestions ds
   where ds.user_id = p_uid and ds.day = v_day and ds.stack = p_stack
     and private.open_suggestion(p_uid, ds.suggested_id)
     and not private.visible_pair(p_uid, ds.suggested_id);

  select count(*) into v_have from public.daily_suggestions ds
   where ds.user_id = p_uid and ds.day = v_day and ds.stack = p_stack;

  if v_have >= coalesce(v_limit, 0) then return; end if;

  insert into public.daily_suggestions (user_id, day, suggested_id, rank, stack)
  select p_uid, v_day, x.cid, (v_have + row_number() over (order by x.score desc))::smallint, p_stack
    from (
      select c.id as cid,
             coalesce(m.percent, 50) + random() * 20
               + case when c.created_at > now() - interval '14 days' then 10 else 0 end
               -- Vertrauens-Bonus: verifiziert (Ausweis + Selfie). Nie für Gold/Geld.
               + case when c.verified_level >= 1 then v_bonus else 0 end as score
        from public.profiles c
        cross join lateral public.value_match(p_uid, c.id) m
       where c.gender <> v.gender
         and private.visible_pair(p_uid, c.id)
         -- heute schon vorgeschlagen (in einem der beiden Stapel)
         and not exists (select 1 from public.daily_suggestions ds
                          where ds.user_id = p_uid and ds.day = v_day and ds.suggested_id = c.id)
         -- in den letzten 30 Tagen bewertet
         and not exists (select 1 from public.likes l
                          where l.from_id = p_uid and l.to_id = c.id
                            and l.created_at > now() - interval '30 days')
         -- schon ein Match (auch beendet)
         and not exists (select 1 from public.matches mt
                          where mt.user_a = least(p_uid, c.id) and mt.user_b = greatest(p_uid, c.id))
         -- Stapel: im Filter oder ausserhalb
         and private.filter_ok(v, c) = (p_stack = 'filter')
       order by score desc
       limit v_limit - v_have
    ) x;
end $$;
revoke all on function private.fill_suggestions(uuid, text) from public, anon, authenticated;
