-- Etappe 2.1: Datenbank-Grundlage
-- Tabellen: profiles, private_details, consents, app_config
-- Grundsatz: Row Level Security auf JEDER Tabelle. Zusätzlich legen
-- Spalten-Rechte fest, welche Felder die App überhaupt ändern darf.

-- ---------------------------------------------------------------
-- Auswahllisten
-- ---------------------------------------------------------------
create type public.gender as enum ('female', 'male');
create type public.marital_status as enum ('single', 'divorced', 'widowed');
create type public.marriage_timing as enum ('within_6_months', 'within_1_year', 'within_2_years', 'not_sure');
create type public.relocate as enum ('yes', 'maybe', 'no');
create type public.cover as enum ('none', 'hijab', 'niqab');
create type public.consent_kind as enum ('terms', 'privacy', 'faith_data');

-- ---------------------------------------------------------------
-- Hilfsfunktion: updated_at automatisch setzen
-- ---------------------------------------------------------------
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------
-- Altersgrenze: mindestens 18 Jahre am Stichtag
-- ---------------------------------------------------------------
create function public.is_adult(p_birthdate date, p_on date default current_date) returns boolean
language sql immutable set search_path = '' as $$
  select p_birthdate is not null
     and p_birthdate >= date '1900-01-01'
     and p_birthdate <= (p_on - interval '18 years')::date;
$$;

-- ---------------------------------------------------------------
-- profiles: öffentliche Profilangaben (andere sehen sie später nur
-- über eine Serverfunktion, nie direkt diese Tabelle)
-- ---------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  gender          public.gender not null,
  birthdate       date not null,
  first_name      text check (char_length(first_name) between 1 and 40),
  city            text check (char_length(city) <= 80),
  country         text check (country ~ '^[A-Z]{2}$'),
  nationality     text check (nationality ~ '^[A-Z]{2}$'),
  job             text check (char_length(job) <= 80),
  education       text check (char_length(education) <= 80),
  height_cm       smallint check (height_cm between 120 and 230),
  weight_kg       smallint check (weight_kg between 30 and 250),
  marital_status  public.marital_status,
  children        smallint check (children between 0 and 20),
  marriage_timing public.marriage_timing,
  relocate        public.relocate,
  languages       text[] not null default '{}' check (cardinality(languages) <= 10),
  about           text check (char_length(about) <= 500),
  ideal_partner   text check (char_length(ideal_partner) <= 500),
  cover           public.cover,            -- nur Frauen, eigene Angabe (Glaubensangabe!)
  income_range    text check (char_length(income_range) <= 40), -- nur Männer, optional
  verified_level  smallint not null default 0 check (verified_level between 0 and 3),
  is_paused       boolean not null default false,
  is_ghost        boolean not null default false,
  is_gold         boolean not null default false,
  market          text,
  lang            text not null default 'de' check (lang in ('de', 'en', 'fr', 'tr', 'ar', 'ur', 'id')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint profiles_adult check (public.is_adult(birthdate, created_at::date)),
  constraint profiles_cover_only_women check (cover is null or gender = 'female'),
  constraint profiles_income_only_men check (income_range is null or gender = 'male')
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- private_details: nur für die Person selbst (Telefon, Mahr)
-- ---------------------------------------------------------------
create table public.private_details (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  phone      text,
  mahr_note  text check (char_length(mahr_note) <= 500),
  updated_at timestamptz not null default now()
);

create trigger private_details_updated_at before update on public.private_details
  for each row execute function public.set_updated_at();

-- Mahr-Vorstellung gibt es nur bei Frauen (SPEC «Profil – nur Frauen»)
create function public.check_mahr_only_women() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.mahr_note is not null
     and (select gender from public.profiles where id = new.user_id) <> 'female' then
    raise exception 'mahr_only_women' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger private_details_mahr before insert or update on public.private_details
  for each row execute function public.check_mahr_only_women();

-- ---------------------------------------------------------------
-- consents: Nachweis der Zustimmungen (AGB, Datenschutz, Glaubensangaben)
-- ---------------------------------------------------------------
create table public.consents (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        public.consent_kind not null,
  version     text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, kind, version)
);

-- ---------------------------------------------------------------
-- app_config: Einstellungen, die ohne neue App-Version änderbar sind
-- ---------------------------------------------------------------
create table public.app_config (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_config (key, value) values
  ('daily_free', '5'),
  ('daily_gold', '25'),
  ('max_active_conversations', '3'),
  ('legal_version', '"2026-12-entwurf"');

-- ---------------------------------------------------------------
-- Row Level Security: auf jeder Tabelle
-- ---------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.private_details enable row level security;
alter table public.consents        enable row level security;
alter table public.app_config      enable row level security;

create policy "eigenes Profil lesen" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "eigenes Profil ändern" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "eigene private Angaben lesen" on public.private_details
  for select to authenticated using (user_id = (select auth.uid()));
create policy "eigene private Angaben ändern" on public.private_details
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "eigene Zustimmungen lesen" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Einstellungen lesen" on public.app_config
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------
-- Rechte: erst alles entziehen, dann gezielt erlauben
-- (Geschlecht, Geburtsdatum, Gold, Verifizierung, Markt, Ghost
--  sind für die App NICHT änderbar)
-- ---------------------------------------------------------------
revoke all on public.profiles, public.private_details, public.consents, public.app_config from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (first_name, city, country, nationality, job, education, height_cm, weight_kg,
              marital_status, children, marriage_timing, relocate, languages, about,
              ideal_partner, cover, income_range, is_paused, lang)
  on public.profiles to authenticated;

grant select on public.private_details to authenticated;
grant update (mahr_note) on public.private_details to authenticated;

grant select on public.consents to authenticated;

grant select on public.app_config to anon, authenticated;

-- ---------------------------------------------------------------
-- Registrierung abschliessen (nach bestätigter Telefonnummer)
-- Prüft auf dem SERVER: angemeldet, Telefon bestätigt, ab 18,
-- alle drei Zustimmungen, noch kein Profil.
-- ---------------------------------------------------------------
create function public.complete_registration(
  p_gender    public.gender,
  p_birthdate date,
  p_consents  public.consent_kind[],
  p_lang      text default 'de'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := auth.uid();
  v_phone   text;
  v_version text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;

  select phone into v_phone from auth.users
   where id = v_uid and phone_confirmed_at is not null;
  if v_phone is null then
    raise exception 'phone_not_confirmed' using errcode = 'check_violation';
  end if;

  if not public.is_adult(p_birthdate) then
    raise exception 'under_18' using errcode = 'check_violation';
  end if;

  if p_consents is null or not (p_consents @> array['terms', 'privacy', 'faith_data']::public.consent_kind[]) then
    raise exception 'consents_missing' using errcode = 'check_violation';
  end if;

  if exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'already_registered' using errcode = 'unique_violation';
  end if;

  select value #>> '{}' into v_version from public.app_config where key = 'legal_version';

  insert into public.profiles (id, gender, birthdate, lang)
    values (v_uid, p_gender, p_birthdate, coalesce(p_lang, 'de'));
  insert into public.private_details (user_id, phone) values (v_uid, v_phone);
  insert into public.consents (user_id, kind, version)
    select v_uid, k, v_version from unnest(array['terms', 'privacy', 'faith_data']::public.consent_kind[]) as k;
end $$;

revoke all on function public.complete_registration(public.gender, date, public.consent_kind[], text) from public, anon;
grant execute on function public.complete_registration(public.gender, date, public.consent_kind[], text) to authenticated;
