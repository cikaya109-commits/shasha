-- Wohnort aus einer Ortsliste, passend zum Wohnland.
--
-- Ortsliste: GeoNames «cities1000» (alle Orte ab ca. 1'000 Einwohnern, Lizenz CC BY 4.0,
-- Quellenhinweis im Impressum). Geladen mit scripts/load-places.mjs.
-- Die App darf die Liste nicht direkt lesen, nur über search_places (max. 20 Treffer).
--
-- Regel: Wer in der App Wohnort oder Wohnland ändert, muss einen Ort aus der Liste
-- wählen, der im Wohnland liegt (Prüfung im Server). Der Ortsname kommt dann aus der Liste.

create extension if not exists unaccent with schema extensions;

create table public.places (
  id          integer primary key,              -- GeoNames-ID
  country     text not null check (country ~ '^[A-Z]{2}$'),
  name        text not null check (char_length(name) <= 80),
  region      text,                              -- Kanton / Bundesland / Provinz
  population  integer not null default 0,
  search      text not null                      -- kleingeschrieben, ohne Akzente, inkl. andere Schreibweisen
);
create index places_country_pop on public.places (country, population desc);

alter table public.places enable row level security;
revoke all on public.places from anon, authenticated;

-- Normalform für die Suche (gleich wie im Ladeskript: klein, ohne Akzente)
create or replace function private.place_key(p text) returns text
language sql immutable set search_path = '' as $$
  select lower(extensions.unaccent(btrim(coalesce(p, ''))));
$$;

-- Suche: nur im gewählten Land, beginnt-mit vor enthält, grössere Orte zuerst
create or replace function public.search_places(p_country text, p_query text)
returns table (id integer, name text, region text)
language plpgsql stable security definer set search_path = '' as $$
declare q text := private.place_key(p_query);
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  if p_country is null or p_country !~ '^[A-Z]{2}$' or char_length(q) < 2 or char_length(q) > 60 then
    return;
  end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select pl.id, pl.name, pl.region
      from public.places pl
     where pl.country = p_country
       and pl.search like '%' || q || '%'
     order by (private.place_key(pl.name) like q || '%') desc, pl.population desc, pl.name
     limit 20;
end $$;

revoke all on function public.search_places(text, text) from public, anon;
grant execute on function public.search_places(text, text) to authenticated;

-- Profil: gewählter Ort
alter table public.profiles add column city_id integer references public.places (id);
grant update (city_id) on public.profiles to authenticated;

-- Server-Prüfung (gilt für die App; Verwaltung/Dienst sind ausgenommen)
create or replace function private.check_city() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pl public.places;
begin
  if coalesce(auth.role(), '') <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.city is not distinct from old.city
     and new.country is not distinct from old.country
     and new.city_id is not distinct from old.city_id then
    return new;
  end if;
  -- Wohnort leeren ist erlaubt (z. B. nach Wechsel des Landes)
  if new.city is null or btrim(new.city) = '' then
    new.city := null;
    new.city_id := null;
    return new;
  end if;
  select * into pl from public.places where id = new.city_id;
  if not found or new.country is null or pl.country <> new.country then
    raise exception 'city_country_mismatch' using errcode = 'check_violation';
  end if;
  new.city := pl.name;
  return new;
end $$;

create trigger profiles_check_city
  before insert or update of city, country, city_id on public.profiles
  for each row execute function private.check_city();
