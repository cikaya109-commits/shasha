-- Etappe 3.3: Testkonten dürfen die erfundenen Testprofile sehen.
-- Welche Telefonnummern Testkonten sind, steht in app_config (ohne neue App-Version änderbar).
-- VOR DEM START: Liste leeren, Testprofile löschen (scripts/demo/seed.mjs remove).

insert into public.app_config (key, value)
values ('tester_phones', '["41790000001", "41790000002", "41790000003", "41790000004"]');

-- Nur die Verwaltung soll die Liste sehen (enthält Telefonnummern)
drop policy "Einstellungen lesen" on public.app_config;
create policy "Einstellungen lesen" on public.app_config
  for select to anon, authenticated using (key <> 'tester_phones');

create function public.mark_tester() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.is_tester := exists (
    select 1 from auth.users u, public.app_config c
     where u.id = new.id and c.key = 'tester_phones'
       and c.value ? u.phone);
  return new;
end $$;
revoke all on function public.mark_tester() from public, anon, authenticated;

create trigger profiles_mark_tester before insert on public.profiles
  for each row execute function public.mark_tester();

-- Bereits registrierte Testkonten nachtragen
update public.profiles p set is_tester = true
  from auth.users u, public.app_config c
 where u.id = p.id and c.key = 'tester_phones' and c.value ? u.phone;
