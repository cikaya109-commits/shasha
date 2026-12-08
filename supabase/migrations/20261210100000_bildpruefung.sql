-- Etappe 5.4: Bildprüfung (Sightengine)
-- * Die Serverfunktion «photos» prüft jedes neue Foto: Nacktheit/Unterwäsche/Bikini → abgelehnt
--   (gar nicht gespeichert), Hauptfoto ohne Gesicht → abgelehnt, Grenzfälle → «pending» für die Moderation.
-- * Andere sehen nur noch geprüfte Fotos (approved). Vorher genügte «nicht abgelehnt».
-- * In Vorschlägen erscheint nur, wessen Hauptfoto geprüft ist.
-- * Als Hauptfoto geht nur ein Foto mit Gesicht, das nicht abgelehnt ist.

alter table public.photos
  add column has_face boolean,
  add column moderation_reason text
    check (moderation_reason in ('unchecked', 'review', 'nudity', 'revealing', 'no_face', 'manual')),
  add column moderation_checked_at timestamptz,
  add column check_attempts smallint not null default 0;

comment on column public.photos.has_face is 'Bildprüfung: echtes, erkennbares Gesicht (null = noch nicht geprüft)';
comment on column public.photos.moderation_reason is 'unchecked = Prüfdienst nicht erreichbar (wird nachgeprüft), review = Grenzfall für die Moderation';

-- Nachprüfen: noch nicht geprüfte Fotos schnell finden
create index photos_unchecked_idx on public.photos (created_at)
  where moderation_status = 'pending' and (moderation_reason is null or moderation_reason = 'unchecked');

-- ---------------------------------------------------------------
-- Andere sehen nur geprüfte Fotos
-- ---------------------------------------------------------------
create or replace function public.photo_access(p_viewer uuid, p_owners uuid[])
returns table (owner_id uuid, photo_id uuid, "position" smallint, status public.photo_status,
               full_path text, blur_path text)
language sql stable security definer set search_path = '' as $$
  with viewer as (
    select v.id from public.profiles v where v.id = p_viewer and v.account_status = 'active'
  ), owners as (
    select o.id,
           o.show_photos_unblurred,
           case
             when o.id = p_viewer then 'self'
             when exists (
               select 1 from public.matches m
                where m.user_a = least(p_viewer, o.id) and m.user_b = greatest(p_viewer, o.id)
                  and m.status <> 'ended' and m.unmatched_at is null)
              and o.account_status = 'active'
              and not exists (select 1 from public.blocks b
                               where (b.blocker_id = p_viewer and b.blocked_id = o.id)
                                  or (b.blocker_id = o.id and b.blocked_id = p_viewer))
               then 'match'
             when exists (
               select 1 from public.daily_suggestions ds
                where ds.user_id = p_viewer and ds.suggested_id = o.id
                  and ds.day = private.local_day(p_viewer))
              and private.visible_pair(p_viewer, o.id)
               then 'suggestion'
           end as relation
      from public.profiles o
     where o.id = any(p_owners) and exists (select 1 from viewer)
  )
  select ph.user_id, ph.id, ph.position, ph.moderation_status,
         case when o.relation in ('self', 'match')
                or (o.relation = 'suggestion' and o.show_photos_unblurred) then ph.path_full end,
         case when o.relation = 'self'
                or (o.relation = 'suggestion' and not o.show_photos_unblurred) then ph.path_blur end
    from owners o
    join public.photos ph on ph.user_id = o.id
   where o.relation is not null
     and (o.relation = 'self' or ph.moderation_status = 'approved')
   order by ph.user_id, ph.position;
$$;

-- ---------------------------------------------------------------
-- Vorschläge: Hauptfoto muss geprüft sein (sonst Gleiches wie in 5.2)
-- ---------------------------------------------------------------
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
       and exists (                                                  -- Hauptfoto hat die Bildprüfung bestanden
             select 1 from public.photos ph
              where ph.user_id = c.id and ph.position = 0 and ph.moderation_status = 'approved')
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

-- ---------------------------------------------------------------
-- Hauptfoto wählen: nur mit Gesicht und nicht abgelehnt
-- ---------------------------------------------------------------
create or replace function public.set_photo_order(p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_own uuid[];
  v_main public.photos;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select coalesce(array_agg(id order by id), '{}') into v_own from public.photos where user_id = v_uid;
  if p_ids is null
     or cardinality(p_ids) <> cardinality(v_own)
     or (select array_agg(x order by x) from unnest(p_ids) as x) is distinct from v_own then
    raise exception 'invalid_photo_order';
  end if;
  select * into v_main from public.photos where id = p_ids[1];
  if v_main.moderation_status = 'rejected' then raise exception 'main_photo_rejected'; end if;
  if v_main.has_face is false then raise exception 'main_photo_needs_face'; end if;
  update public.photos ph
     set position = o.ord - 1
    from unnest(p_ids) with ordinality as o(id, ord)
   where ph.id = o.id and ph.user_id = v_uid;
end $$;
