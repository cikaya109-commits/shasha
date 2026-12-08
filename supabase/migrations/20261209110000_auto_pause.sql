-- Etappe 5.2: Automatische Pause nach Meldungen
-- Nach Meldungen von 3 verschiedenen Personen (Zahl in app_config) wird ein Konto pausiert,
-- bis die Moderation es geprüft hat:
--   - es erscheint in niemandes Vorschlägen und kann kein Interesse mehr bekommen oder zeigen,
--   - es bekommt selbst keine Vorschläge mehr,
--   - bestehende Matches und Chats bleiben (SPEC: «Pause: bestehende Chats bleiben»).
-- Mitzählen nur Meldungen, die nicht verworfen wurden, von aktiven Konten. Melden konnte
-- ohnehin nur, wer das Profil kennt (Vorschlag, Interesse oder Match).

alter table public.profiles add column review_paused_at timestamptz;
-- Kein Schreibrecht für die App (Spalten-Rechte bleiben wie bisher)

insert into public.app_config (key, value) values ('report_pause_threshold', '3');

-- Sichtbarkeit: wer in Prüfung ist, wird nicht gezeigt und sieht selbst niemanden
create or replace function private.visible_pair(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.profiles v
      join public.profiles c on c.id = p_c
      join auth.users u on u.id = c.id
     where v.id = p_v
       and c.id <> v.id
       and c.gender <> v.gender                                      -- Frauen sehen Männer, Männer Frauen
       and c.account_status = 'active'                               -- keine gesperrten Konten
       and not c.is_paused                                           -- keine pausierten Konten
       and c.review_paused_at is null                                -- nicht wegen Meldungen in Prüfung
       and v.review_paused_at is null                                -- wer in Prüfung ist, sieht niemanden
       and u.phone_confirmed_at is not null                          -- Telefon bestätigt
       and public.is_adult(c.birthdate)                              -- ab 18
       and public.profile_is_complete(c)                             -- vollständig, mind. 1 Foto
       and (not c.is_demo or v.is_tester)                            -- Testprofile nur für Testkonten
       and (not c.is_ghost or exists (                               -- Ghost: nur wer Interesse von ihr/ihm bekam
             select 1 from public.likes l
              where l.from_id = c.id and l.to_id = v.id and l.action = 'interest'))
       and not exists (                                              -- Blockierung in beide Richtungen
             select 1 from public.blocks b
              where (b.blocker_id = v.id and b.blocked_id = c.id)
                 or (b.blocker_id = c.id and b.blocked_id = v.id))
       and not coalesce((select m.excluded from public.value_match(v.id, c.id) m), false)  -- Dealbreaker
  );
$$;


create function private.check_report_pause() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer := coalesce((select (value #>> '{}')::integer from public.app_config where key = 'report_pause_threshold'), 3);
  v_count integer;
begin
  select count(distinct r.reporter_id) into v_count
    from public.reports r
    join public.profiles p on p.id = r.reporter_id and p.account_status = 'active'
   where r.reported_id = new.reported_id and r.status <> 'dismissed';
  if v_count >= v_limit then
    update public.profiles set review_paused_at = now()
     where id = new.reported_id and review_paused_at is null;
  end if;
  return new;
end $$;
revoke all on function private.check_report_pause() from public, anon, authenticated;

create trigger reports_auto_pause
  after insert on public.reports
  for each row execute function private.check_report_pause();

-- Für die Moderation (Etappe 7: Admin-Seite): Prüfung abschliessen und Konto wieder freigeben.
-- Offene Meldungen gelten danach als geprüft und zählen nicht mehr.
create function public.moderation_resume(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.reports set status = 'reviewed' where reported_id = p_id and status = 'open';
  update public.profiles set review_paused_at = null where id = p_id;
end $$;
revoke all on function public.moderation_resume(uuid) from public, anon, authenticated;
grant execute on function public.moderation_resume(uuid) to service_role;
