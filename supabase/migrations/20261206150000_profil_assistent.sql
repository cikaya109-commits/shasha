-- Etappe 2.3: Profil-Assistent
-- * Einkommen nur noch als feste Spanne (keine freie Eingabe)
-- * Sprachen nur als Sprach-Kürzel (z. B. 'de', 'ar')
-- * Pflichtfelder: eine Regel, die App und Server gleich verwenden

-- Einkommensspanne: feste Stufen pro Monat
alter table public.profiles drop constraint if exists profiles_income_range_check;
alter table public.profiles add constraint profiles_income_range_values
  check (income_range is null or income_range in ('under_3k', '3k_5k', '5k_8k', '8k_12k', 'over_12k'));

-- Sprachen: nur Kürzel aus 2–3 Kleinbuchstaben, ohne Doppelte
create function public.valid_language_codes(p text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(c ~ '^[a-z]{2,3}$'), true)
     and count(*) = count(distinct c)
  from unnest(p) as c;
$$;

alter table public.profiles add constraint profiles_languages_codes
  check (public.valid_language_codes(languages));

-- Welche Pflichtfelder fehlen noch? (Fotos kommen in 2.4 dazu)
create function public.profile_missing_fields(p public.profiles) returns text[]
language sql stable set search_path = '' as $$
  select array_remove(array[
    case when p.first_name is null or btrim(p.first_name) = '' then 'first_name' end,
    case when p.nationality is null then 'nationality' end,
    case when p.country is null then 'country' end,
    case when p.city is null or btrim(p.city) = '' then 'city' end,
    case when p.job is null or btrim(p.job) = '' then 'job' end,
    case when p.education is null or btrim(p.education) = '' then 'education' end,
    case when p.height_cm is null then 'height_cm' end,
    case when p.marital_status is null then 'marital_status' end,
    case when p.children is null then 'children' end,
    case when p.marriage_timing is null then 'marriage_timing' end,
    case when p.relocate is null then 'relocate' end,
    case when cardinality(p.languages) = 0 then 'languages' end,
    case when p.about is null or char_length(btrim(p.about)) < 20 then 'about' end
  ], null);
$$;

create function public.profile_is_complete(p public.profiles) returns boolean
language sql stable set search_path = '' as $$
  select cardinality(public.profile_missing_fields(p)) = 0;
$$;

revoke all on function public.profile_missing_fields(public.profiles) from public, anon;
revoke all on function public.profile_is_complete(public.profiles) from public, anon;
grant execute on function public.profile_missing_fields(public.profiles) to authenticated;
grant execute on function public.profile_is_complete(public.profiles) to authenticated;
