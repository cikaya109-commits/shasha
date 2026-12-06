-- Etappe 2.4: Fotos
-- * Tabelle photos: bis 6 Fotos pro Person, Position 0 = Hauptfoto
-- * Zwei private Ablagen: photos-full (scharf) und photos-blur (unscharf, vom Server erzeugt)
-- * Hochladen und Löschen nur über die Serverfunktion «photos»; die App darf nur lesen
-- * Wer welches Foto sehen darf, entscheidet eine einzige Funktion (can_view_photo).
--   Heute: nur die Person selbst. Etappe 3 ergänzt: unscharf für passende Profile,
--   scharf erst nach gegenseitigem Interesse.

create type public.photo_status as enum ('pending', 'approved', 'rejected');

create table public.photos (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  path_full         text not null unique,
  path_blur         text not null unique,
  position          smallint not null check (position between 0 and 5),
  moderation_status public.photo_status not null default 'pending',
  created_at        timestamptz not null default now(),
  constraint photos_position_unique unique (user_id, position) deferrable initially deferred,
  constraint photos_paths_own_folder check (
    path_full like user_id::text || '/%' and path_blur like user_id::text || '/%'
  )
);

create index photos_user_idx on public.photos (user_id, position);

-- Höchstens 6 Fotos pro Person
create function public.check_max_photos() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('photos:' || new.user_id::text));
  if (select count(*) from public.photos where user_id = new.user_id) >= 6 then
    raise exception 'max_6_photos';
  end if;
  return new;
end $$;

create trigger photos_max_6 before insert on public.photos
  for each row execute function public.check_max_photos();

alter table public.photos enable row level security;

create policy photos_select_own on public.photos
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.photos from anon, authenticated;
grant select on public.photos to authenticated;

-- Reihenfolge ändern (z. B. neues Hauptfoto): nur eigene Fotos, alle genau einmal
create function public.set_photo_order(p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_own uuid[];
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select coalesce(array_agg(id order by id), '{}') into v_own from public.photos where user_id = v_uid;
  if p_ids is null
     or cardinality(p_ids) <> cardinality(v_own)
     or (select array_agg(x order by x) from unnest(p_ids) as x) is distinct from v_own then
    raise exception 'invalid_photo_order';
  end if;
  update public.photos ph
     set position = o.ord - 1
    from unnest(p_ids) with ordinality as o(id, ord)
   where ph.id = o.id and ph.user_id = v_uid;
end $$;

revoke all on function public.set_photo_order(uuid[]) from public, anon;
grant execute on function public.set_photo_order(uuid[]) to authenticated;

-- ---------------------------------------------------------------
-- Ablagen (Storage) – privat, nur JPEG, höchstens 5 MB
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos-full', 'photos-full', false, 5242880, array['image/jpeg']),
       ('photos-blur', 'photos-blur', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- Wer darf ein Foto sehen? (eine Stelle für alle Regeln)
create function public.can_view_photo(p_bucket text, p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and p_bucket in ('photos-full', 'photos-blur')
     and exists (
       select 1 from public.photos ph
        where ph.user_id = auth.uid()
          and (case when p_bucket = 'photos-full' then ph.path_full else ph.path_blur end) = p_path
     );
$$;

revoke all on function public.can_view_photo(text, text) from public, anon;
grant execute on function public.can_view_photo(text, text) to authenticated;

create policy photos_read on storage.objects
  for select to authenticated
  using (bucket_id in ('photos-full', 'photos-blur') and public.can_view_photo(bucket_id, name));
-- Bewusst KEINE Regeln für insert/update/delete: Schreiben nur über die Serverfunktion.

-- ---------------------------------------------------------------
-- Pflichtfelder: mindestens 1 Foto (das nicht abgelehnt wurde)
-- ---------------------------------------------------------------
create or replace function public.profile_missing_fields(p public.profiles) returns text[]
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
    case when p.about is null or char_length(btrim(p.about)) < 20 then 'about' end,
    case when not exists (
      select 1 from public.photos ph where ph.user_id = p.id and ph.moderation_status <> 'rejected'
    ) then 'photos' end
  ], null);
$$;
