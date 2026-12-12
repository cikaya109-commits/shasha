-- Wo auf dem Foto ist das Gesicht? (0 = oberer Rand, 1 = unterer Rand)
-- Kommt von der Bildprüfung beim Hochladen. Die App schneidet mittig zu und rückt das Bild nur,
-- wenn sonst der Kopf abgeschnitten würde.
alter table public.photos
  add column face_top real check (face_top between 0 and 1),
  add column face_bottom real check (face_bottom between 0 and 1),
  add constraint photos_face_order check (face_top is null or face_bottom is null or face_top < face_bottom);

comment on column public.photos.face_top is 'Oberkante des Gesichts (Anteil der Bildhöhe), null = unbekannt';
comment on column public.photos.face_bottom is 'Unterkante des Gesichts (Anteil der Bildhöhe), null = unbekannt';

-- photo_access liefert die Gesichtslage mit (neue Spalten → Funktion neu anlegen)
drop function public.photo_access(uuid, uuid[]);
create function public.photo_access(p_viewer uuid, p_owners uuid[])
returns table (owner_id uuid, photo_id uuid, "position" smallint, status public.photo_status,
               full_path text, blur_path text, face_top real, face_bottom real)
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
             when private.gold_admirer(p_viewer, o.id)
              and private.visible_pair(p_viewer, o.id)
               then 'suggestion'                                   -- Gold: wer mir Interesse zeigte (gleiche Regeln wie Vorschlag)
             when exists (
               select 1 from public.daily_suggestions ds
                where ds.user_id = p_viewer and ds.suggested_id = o.id
                  and ds.day = private.local_day(p_viewer))
              and private.visible_pair(p_viewer, o.id)
              and not private.suggestion_locked(p_viewer, o.id)   -- gesperrt: keine Fotos
               then 'suggestion'
           end as relation
      from public.profiles o
     where o.id = any(p_owners) and exists (select 1 from viewer)
  )
  select ph.user_id, ph.id, ph.position, ph.moderation_status,
         case when o.relation in ('self', 'match')
                or (o.relation = 'suggestion' and o.show_photos_unblurred) then ph.path_full end,
         case when o.relation = 'self'
                or (o.relation = 'suggestion' and not o.show_photos_unblurred) then ph.path_blur end,
         ph.face_top, ph.face_bottom
    from owners o
    join public.photos ph on ph.user_id = o.id
   where o.relation is not null
     and (o.relation = 'self' or ph.moderation_status = 'approved')
   order by ph.user_id, ph.position;
$$;
revoke all on function public.photo_access(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.photo_access(uuid, uuid[]) to service_role;

-- Nur der Server (Bildprüfung) trägt die Gesichtslage ein
grant update (face_top, face_bottom) on public.photos to service_role;

