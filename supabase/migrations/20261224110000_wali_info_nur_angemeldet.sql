-- Wali: Einladung prüfen nur noch mit Anmeldung (Projektregel: keine Funktion mit erweiterten Rechten für Besucher).
-- Der Wali meldet sich zuerst mit seiner Nummer an, sieht dann, wer ihn einlädt, und bestätigt.
revoke execute on function public.guardian_invite_info(text) from anon;
