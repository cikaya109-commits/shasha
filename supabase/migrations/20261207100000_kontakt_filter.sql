-- Etappe 3.6: Keine Kontaktangaben in Profiltexten.
-- Telefonnummern, E-Mail-Adressen und Links werden abgelehnt, damit Kontakt
-- erst nach gegenseitigem Interesse über den Chat entsteht (Schutz vor Betrug).
-- Die App prüft dieselben Regeln vorab (src/lib/contact.ts); entscheidend ist der Server.

-- Gibt 'phone', 'email', 'link' oder null zurück.
create function private.contact_kind(p_text text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  t text;
  m text[];
  run text;
begin
  if p_text is null or btrim(p_text) = '' then return null; end if;

  -- Arabische, persische und breite Ziffern sowie breite Zeichen vereinheitlichen
  t := lower(translate(p_text,
    '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９＠．',
    '012345678901234567890123456789@.'));

  -- E-Mail, auch verschleiert: name (at) mail (dot) com
  if t ~ '[a-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\{at\})\s*[a-z0-9-]+(\.|\s*\(dot\)\s*|\s*\[dot\]\s*|\s*\(punkt\)\s*)[a-z]{2,}' then
    return 'email';
  end if;

  -- Links und Profil-Namen
  if t ~ '(https?://|www\.|wa\.me/|t\.me/)'
     or t ~ '\m[a-z0-9-]{2,}\.(com|net|org|ch|de|io|app|info|ly|gg|pk|ae|uk|tv|xyz|online|site|shop|biz|link|fr|tr|nl)\M'
     or t ~ '(^|[\s(])@[a-z0-9_.]{3,}' then
    return 'link';
  end if;

  -- Telefonnummer: mindestens 8 Ziffern, auch mit Leerzeichen, Punkt, Strich, Klammern
  for m in select regexp_matches(t, '\+?[0-9][0-9 ().\-/]{6,}[0-9]', 'g') loop
    run := m[1];
    if length(regexp_replace(run, '[^0-9]', '', 'g')) >= 8
       and run !~ '^\s*(19|20)[0-9]{2}\s*[-/]\s*(19|20)[0-9]{2}\s*$'          -- Jahre: 2010-2015
       and run !~ '^\s*[0-9]{1,2}[./][0-9]{1,2}[./]((19|20)[0-9]{2}|[0-9]{2})\s*$' -- Datum: 12.03.1990
    then
      return 'phone';
    end if;
  end loop;

  return null;
end $$;

revoke all on function private.contact_kind(text) from public;

-- Profiltexte prüfen
create function private.check_profile_texts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  f text;
  v text;
begin
  foreach f in array array['first_name', 'city', 'job', 'education', 'about', 'ideal_partner'] loop
    v := to_jsonb(new) ->> f;
    if private.contact_kind(v) is not null then
      raise exception 'contact_not_allowed' using errcode = 'check_violation', detail = f;
    end if;
  end loop;
  return new;
end $$;

create trigger profiles_no_contact
  before insert or update of first_name, city, job, education, about, ideal_partner on public.profiles
  for each row execute function private.check_profile_texts();

-- Mahr-Notiz ebenso
create function private.check_mahr_text() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.contact_kind(new.mahr_note) is not null then
    raise exception 'contact_not_allowed' using errcode = 'check_violation', detail = 'mahr_note';
  end if;
  return new;
end $$;

create trigger private_details_no_contact
  before insert or update of mahr_note on public.private_details
  for each row execute function private.check_mahr_text();
