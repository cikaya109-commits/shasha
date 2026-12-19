-- Begleitung im Chat (von der Gründerin freigegeben, 19.12.2026)
-- Eine kleine ruhige Karte im Chat, passend zum Alter des Matches. Jeder Schritt hat ein Zeitfenster;
-- es gibt höchstens eine Karte auf einmal. «Ansehen» oder «Später» blendet sie für immer aus.
--   starter  ab Tag 3  (mind. 3 Nachrichten)       Gesprächsstarter
--   wali     ab Tag 7  (nur Frau, ohne aktiven Wali) Wali einladen
--   call     ab Tag 10 (beide erlauben Anrufe, noch kein Anruf)  Anrufen
--   nikah    ab Tag 14                              Fragen vor der Nikah
--   family   ab Tag 21                              Mit Familie an einem öffentlichen Ort treffen
--   story    ab Tag 30 (noch keine Geschichte)      Erfolgsgeschichte
-- Ab Tag 7 nur, wenn in den letzten 7 Tagen beide geschrieben haben (das Gespräch läuft).
-- Keine Mitteilungen aufs Handy. Der Server liest dafür keine Inhalte, nur Anzahl und Zeitpunkt.
-- Gespeichert wird nur, welche Karte jemand gesehen hat (private.companion_seen).
-- Schalter Profil → «Hinweise im Chat» (profiles.companion_hints); Notschalter companion_enabled.

alter table public.profiles add column companion_hints boolean not null default true;
grant update (companion_hints) on public.profiles to authenticated;

insert into public.app_config (key, value) values ('companion_enabled', 'true')
on conflict (key) do nothing;

create table private.companion_seen (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade,
  step     text not null check (step in ('starter', 'wali', 'call', 'nikah', 'family', 'story')),
  at       timestamptz not null default now(),
  primary key (user_id, match_id, step)
);
alter table private.companion_seen enable row level security;

-- Der Schritt, dessen Zeitfenster gerade gilt (ohne Prüfung der Bedingungen)
create function private.companion_window(p_days numeric) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_days >= 30 then 'story'
    when p_days >= 21 then 'family'
    when p_days >= 14 then 'nikah'
    when p_days >= 10 then 'call'
    when p_days >= 7  then 'wali'
    when p_days >= 3  then 'starter'
  end
$$;

create function public.get_companion_step(p_match uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
        m public.matches;
        v_other uuid;
        v_step text;
begin
  select * into m from public.matches where id = p_match;
  if m.id is null or v_uid not in (m.user_a, m.user_b) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if m.status <> 'active' or not coalesce(private.cfg_bool('companion_enabled', true), true) then return null; end if;
  if not (select companion_hints from public.profiles where id = v_uid) then return null; end if;
  v_other := case when m.user_a = v_uid then m.user_b else m.user_a end;

  v_step := private.companion_window(extract(epoch from now() - m.created_at) / 86400);
  if v_step is null then return null; end if;
  if exists (select 1 from private.companion_seen s where s.user_id = v_uid and s.match_id = p_match and s.step = v_step) then
    return null;
  end if;

  if v_step = 'starter' then
    if (select count(*) from public.messages where match_id = p_match) < 3 then return null; end if;
  else
    -- Gespräch läuft: beide haben in den letzten 7 Tagen geschrieben
    if not exists (select 1 from public.messages where match_id = p_match and sender_id = v_uid and created_at > now() - interval '7 days')
       or not exists (select 1 from public.messages where match_id = p_match and sender_id = v_other and created_at > now() - interval '7 days') then
      return null;
    end if;
  end if;

  if v_step = 'wali' then
    if (select gender from public.profiles where id = v_uid) <> 'female'
       or exists (select 1 from public.guardians g where g.user_id = v_uid and g.status = 'active') then
      return null;
    end if;
  elsif v_step = 'call' then
    if exists (select 1 from public.profiles where id in (v_uid, v_other) and not calls_allowed)
       or exists (select 1 from public.calls c where c.match_id = p_match and c.status in ('active', 'ended')) then
      return null;
    end if;
  elsif v_step = 'story' then
    if exists (select 1 from private.success_stories st where st.match_id = p_match) then return null; end if;
  end if;
  return v_step;
end $$;
revoke all on function public.get_companion_step(uuid) from public, anon;
grant execute on function public.get_companion_step(uuid) to authenticated;

create function public.dismiss_companion_step(p_match uuid, p_step text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if not exists (select 1 from public.matches m where m.id = p_match and v_uid in (m.user_a, m.user_b)) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if p_step not in ('starter', 'wali', 'call', 'nikah', 'family', 'story') then
    raise exception 'invalid_step' using errcode = 'check_violation';
  end if;
  insert into private.companion_seen (user_id, match_id, step) values (v_uid, p_match, p_step)
  on conflict do nothing;
end $$;
revoke all on function public.dismiss_companion_step(uuid, text) from public, anon;
grant execute on function public.dismiss_companion_step(uuid, text) to authenticated;

-- Datenauskunft: gesehene Hinweise ergänzen (Rest der Funktion bleibt gleich)
do $$
declare v_def text;
begin
  v_def := pg_get_functiondef('public.export_my_data()'::regprocedure);
  if position('''companion_hints_seen''' in v_def) = 0 then
    v_def := replace(v_def, '''blocked'', coalesce(',
      '''companion_hints_seen'', coalesce((select jsonb_agg(jsonb_build_object(''step'', cs.step, ''at'', cs.at) order by cs.at)
                                      from private.companion_seen cs where cs.user_id = v_uid), ''[]''::jsonb),
    ''blocked'', coalesce(');
    if position('''companion_hints_seen''' in v_def) = 0 then raise exception 'export_my_data nicht angepasst'; end if;
    execute v_def;
  end if;
end $$;
