-- Etappe 5.1: Melden
-- Meldungen sieht nur die Moderation (Admin-Seite folgt in Etappe 7). Die App kann
-- nur über report_user() melden, nie lesen. Die gemeldete Person erfährt nicht, wer meldet.

create type public.report_reason as enum ('fake', 'photos', 'harassment', 'money', 'contact', 'underage', 'other');

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason      public.report_reason not null,
  note        text check (note is null or char_length(note) between 1 and 500),
  match_id    uuid references public.matches (id) on delete set null,
  blocked     boolean not null default false,
  status      text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at  timestamptz not null default now(),
  check (reporter_id <> reported_id),
  unique (reporter_id, reported_id)          -- jede Person kann eine andere nur einmal melden
);
create index reports_reported_idx on public.reports (reported_id, status);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);

alter table public.reports enable row level security;
-- Keine Regeln für die App: niemand liest oder schreibt direkt
revoke all on public.reports from anon, authenticated;

-- Kennt die meldende Person das Profil wirklich? (Vorschlag, Interesse oder Match – in eine Richtung reicht)
create function private.knows_profile(p_uid uuid, p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.daily_suggestions
                  where (user_id = p_uid and suggested_id = p_other) or (user_id = p_other and suggested_id = p_uid))
      or exists (select 1 from public.likes
                  where (from_id = p_uid and to_id = p_other) or (from_id = p_other and to_id = p_uid))
      or exists (select 1 from public.matches
                  where user_a = least(p_uid, p_other) and user_b = greatest(p_uid, p_other))
$$;
revoke all on function private.knows_profile(uuid, uuid) from public, anon;

create function public.report_user(p_id uuid, p_reason public.report_reason, p_note text, p_block boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_note  text := nullif(btrim(private.clean_text(coalesce(p_note, ''))), '');
  v_match uuid;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'not_registered' using errcode = 'insufficient_privilege';
  end if;
  if p_id is null or p_id = v_uid or p_reason is null or not private.knows_profile(v_uid, p_id) then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'note_too_long' using errcode = 'check_violation';
  end if;
  -- Bremse gegen Massenmeldungen: höchstens 10 in 24 Stunden
  if (select count(*) from public.reports
       where reporter_id = v_uid and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too_many_reports' using errcode = 'check_violation';
  end if;

  select id into v_match from public.matches
   where user_a = least(v_uid, p_id) and user_b = greatest(v_uid, p_id);

  -- Schon gemeldet: nichts doppelt zählen (Antwort bleibt gleich, damit nichts verraten wird)
  insert into public.reports (reporter_id, reported_id, reason, note, match_id, blocked)
  values (v_uid, p_id, p_reason, v_note, v_match, coalesce(p_block, false))
  on conflict (reporter_id, reported_id) do nothing;

  if coalesce(p_block, false) then
    perform public.block_user(p_id);
  end if;
end $$;

revoke all on function public.report_user(uuid, public.report_reason, text, boolean) from public, anon;
grant execute on function public.report_user(uuid, public.report_reason, text, boolean) to authenticated;
