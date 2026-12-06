-- Etappe 3.2: Foto-Links nur noch über den Server
-- Die App kann keine Links mehr selbst erzeugen (Sicherheits-Check Punkt 3).
-- Die Serverfunktion «photo-links» fragt photo_access() und signiert kurz gültige Links.

-- Direkten Lesezugriff auf die Foto-Ablagen abschalten
drop policy photos_read on storage.objects;
drop function private.can_view_photo(text, text);

-- Welche Fotos darf p_viewer von p_owners sehen, und in welcher Version?
--   selbst:                  alle eigenen Fotos, scharf und unscharf
--   aktiver Match:           scharf
--   heutiger Vorschlag:      unscharf (scharf, wenn die Person die Unschärfe abgeschaltet hat)
--   alle anderen:            nichts
-- Abgelehnte Fotos sehen nur die Besitzer selbst.
create function public.photo_access(p_viewer uuid, p_owners uuid[])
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
     and (o.relation = 'self' or ph.moderation_status <> 'rejected')
   order by ph.user_id, ph.position;
$$;

revoke all on function public.photo_access(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.photo_access(uuid, uuid[]) to service_role;
