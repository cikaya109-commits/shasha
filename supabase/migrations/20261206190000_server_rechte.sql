-- Die Serverfunktion «photos» arbeitet mit der Server-Rolle (service_role).
-- Neue Supabase-Projekte geben dieser Rolle keine Tabellenrechte mehr automatisch,
-- darum hier gezielt nur das Nötige:
-- * Profile lesen (ist die Person registriert?)
-- * Fotos lesen, anlegen, Position ändern, löschen
grant usage on schema public to service_role;
grant select on public.profiles to service_role;
grant select, insert, delete on public.photos to service_role;
grant update (position) on public.photos to service_role;
