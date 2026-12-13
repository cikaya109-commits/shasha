-- Orts-Regel vorübergehend aus, bis das App-Update mit der Ortsauswahl verteilt ist
-- (sonst können ältere App-Stände Wohnort/Land nicht speichern).
-- Wieder einschalten mit: alter table public.profiles enable trigger profiles_check_city;
alter table public.profiles disable trigger profiles_check_city;
