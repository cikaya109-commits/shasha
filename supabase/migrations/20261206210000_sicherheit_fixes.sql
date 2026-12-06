-- Etappe 2.6: Behebungen aus dem Sicherheits-Check
-- (9)  Zähler für Foto-Uploads, damit die Serverfunktion höchstens 30 pro Tag zulässt
-- (11) Foto-Prüfung in einen nicht öffentlichen Bereich («private»), damit sie nicht
--      mehr über die Schnittstelle aufrufbar ist (nur noch von der Ablage-Regel)

create table public.photo_upload_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index photo_upload_log_user_idx on public.photo_upload_log (user_id, created_at);

alter table public.photo_upload_log enable row level security;
-- Bewusst keine Regeln: nur der Server liest und schreibt
revoke all on public.photo_upload_log from anon, authenticated;
grant select, insert on public.photo_upload_log to service_role;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.can_view_photo(p_bucket text, p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and p_bucket in ('photos-full', 'photos-blur')
     and exists (
       select 1 from public.photos ph
        where ph.user_id = auth.uid()
          and (case when p_bucket = 'photos-full' then ph.path_full else ph.path_blur end) = p_path
     );
$$;
revoke all on function private.can_view_photo(text, text) from public, anon;
grant execute on function private.can_view_photo(text, text) to authenticated;

drop policy photos_read on storage.objects;
create policy photos_read on storage.objects
  for select to authenticated
  using (bucket_id in ('photos-full', 'photos-blur') and private.can_view_photo(bucket_id, name));

drop function public.can_view_photo(text, text);
