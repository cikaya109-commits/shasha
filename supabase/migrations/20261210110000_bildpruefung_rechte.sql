-- Etappe 5.4: Die Serverfunktion «photos» darf das Prüfergebnis nachtragen (Nachprüfung).
-- Weiterhin nur diese Spalten – Pfade und Besitzer bleiben unveränderlich.
grant update (moderation_status, moderation_reason, has_face, moderation_checked_at, check_attempts)
  on public.photos to service_role;
