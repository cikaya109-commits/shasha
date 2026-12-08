-- Etappe 5.3: Textfilter für Geldforderungen und Beleidigungen
-- Chat: Nachricht bleibt sichtbar, wird aber markiert (messages.flag) – für die Moderation
--       und damit die App beim Gegenüber einen Sicherheitshinweis zeigen kann.
-- Profiltexte: werden abgelehnt (text_not_allowed).
-- Die Wortlisten liegen in einer Tabelle und können ohne App-Update ergänzt werden.

create table private.moderation_terms (
  term  text not null,
  kind  text not null check (kind in ('insult', 'money')),
  scope text not null default 'all' check (scope in ('all', 'chat')),  -- 'chat': nur im Chat markieren, Profil erlaubt
  primary key (term, kind)
);
revoke all on private.moderation_terms from public, anon, authenticated;

-- Text für den Wortvergleich: klein, ohne unsichtbare Zeichen, Satzzeichen → Leerzeichen, mit Leerzeichen am Rand
create function private.norm_words(p_text text) returns text
language sql immutable set search_path = '' as $$
  select ' ' || btrim(regexp_replace(lower(private.strip_invisible(coalesce(p_text, ''))),
                                     '[[:space:][:punct:]،؟؛«»“”„‘’‚…–—·•]+', ' ', 'g')) || ' '
$$;

-- 'money', 'insult' oder null. p_chat: auch Begriffe, die nur im Chat markiert werden.
create function private.text_flag(p_text text, p_chat boolean) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  w text := private.norm_words(p_text);
  raw text := lower(private.strip_invisible(coalesce(p_text, '')));
begin
  if btrim(w) = '' then return null; end if;
  -- IBAN (z. B. CH93 0076 2011 6238 5295 7)
  if raw ~ '\m[a-z]{2}[0-9]{2}(\s?[a-z0-9]{4}){3,7}(\s?[a-z0-9]{1,4})?\M' then
    return 'money';
  end if;
  if exists (select 1 from private.moderation_terms t
              where t.kind = 'money' and (p_chat or t.scope = 'all')
                and position(private.norm_words(t.term) in w) > 0) then
    return 'money';
  end if;
  if exists (select 1 from private.moderation_terms t
              where t.kind = 'insult' and (p_chat or t.scope = 'all')
                and position(private.norm_words(t.term) in w) > 0) then
    return 'insult';
  end if;
  return null;
end $$;
revoke all on function private.text_flag(text, boolean) from public, anon;

insert into private.moderation_terms (term, kind, scope) values
-- Geldforderungen (überall)
  ('western union', 'money', 'all'), ('moneygram', 'money', 'all'), ('wire transfer', 'money', 'all'),
  ('gift card', 'money', 'all'), ('giftcard', 'money', 'all'), ('itunes card', 'money', 'all'), ('steam card', 'money', 'all'),
  ('geschenkkarte', 'money', 'all'), ('gutscheinkarte', 'money', 'all'), ('carte cadeau', 'money', 'all'),
  ('schick mir geld', 'money', 'all'), ('schicke mir geld', 'money', 'all'), ('sende mir geld', 'money', 'all'),
  ('überweise mir', 'money', 'all'), ('leih mir geld', 'money', 'all'), ('ich brauche geld', 'money', 'all'),
  ('send me money', 'money', 'all'), ('i need money', 'money', 'all'), ('lend me money', 'money', 'all'),
  ('envoie moi de l argent', 'money', 'all'), ('envoie moi de largent', 'money', 'all'), ('prête moi de l argent', 'money', 'all'),
  ('j ai besoin d argent', 'money', 'all'),
  ('bana para gönder', 'money', 'all'), ('para gönder', 'money', 'all'), ('paraya ihtiyacım var', 'money', 'all'), ('borç ver', 'money', 'all'),
  ('kirim uang', 'money', 'all'), ('kirimkan uang', 'money', 'all'), ('transfer uang', 'money', 'all'), ('pinjam uang', 'money', 'all'), ('butuh uang', 'money', 'all'),
  ('ارسل لي مال', 'money', 'all'), ('أرسل لي مال', 'money', 'all'), ('ارسل لي فلوس', 'money', 'all'), ('أحتاج مال', 'money', 'all'), ('احتاج فلوس', 'money', 'all'),
  ('پیسے بھیجو', 'money', 'all'), ('پیسے بھیجیں', 'money', 'all'), ('مجھے پیسے چاہیے', 'money', 'all'), ('paise bhejo', 'money', 'all'),
-- Nur im Chat verdächtig (im Profil normal möglich)
  ('bitcoin', 'money', 'chat'), ('usdt', 'money', 'chat'), ('crypto wallet', 'money', 'chat'), ('krypto wallet', 'money', 'chat'),
  ('wallet adresse', 'money', 'chat'), ('wallet address', 'money', 'chat'), ('investition', 'money', 'chat'), ('investment', 'money', 'chat'),
  ('kontonummer', 'money', 'chat'), ('bankverbindung', 'money', 'chat'), ('bank account', 'money', 'chat'), ('paypal', 'money', 'chat'),
  ('überweisung', 'money', 'chat'), ('virement', 'money', 'chat'), ('rib', 'money', 'chat'), ('havale', 'money', 'chat'), ('iban', 'money', 'chat'),
  ('rekening', 'money', 'chat'), ('حوالة', 'money', 'chat'), ('تحويل', 'money', 'chat'),
-- Beleidigungen (Deutsch)
  ('arschloch', 'insult', 'all'), ('wichser', 'insult', 'all'), ('hurensohn', 'insult', 'all'), ('hure', 'insult', 'all'),
  ('schlampe', 'insult', 'all'), ('fotze', 'insult', 'all'), ('missgeburt', 'insult', 'all'), ('spast', 'insult', 'all'),
  ('nutte', 'insult', 'all'), ('schwuchtel', 'insult', 'all'), ('fick dich', 'insult', 'all'), ('verpiss dich', 'insult', 'all'),
  ('halt die fresse', 'insult', 'all'), ('drecksau', 'insult', 'all'), ('kanake', 'insult', 'all'),
-- Englisch
  ('asshole', 'insult', 'all'), ('bitch', 'insult', 'all'), ('whore', 'insult', 'all'), ('slut', 'insult', 'all'),
  ('cunt', 'insult', 'all'), ('motherfucker', 'insult', 'all'), ('fuck you', 'insult', 'all'), ('retard', 'insult', 'all'),
  ('faggot', 'insult', 'all'), ('dickhead', 'insult', 'all'),
-- Französisch
  ('connard', 'insult', 'all'), ('connasse', 'insult', 'all'), ('salope', 'insult', 'all'), ('pute', 'insult', 'all'),
  ('enculé', 'insult', 'all'), ('fils de pute', 'insult', 'all'), ('ta gueule', 'insult', 'all'), ('nique ta mère', 'insult', 'all'),
  ('va te faire foutre', 'insult', 'all'),
-- Türkisch
  ('orospu', 'insult', 'all'), ('piç', 'insult', 'all'), ('siktir', 'insult', 'all'), ('amına koyayım', 'insult', 'all'),
  ('şerefsiz', 'insult', 'all'), ('yavşak', 'insult', 'all'), ('gerizekalı', 'insult', 'all'), ('kahpe', 'insult', 'all'),
-- Arabisch
  ('شرموطة', 'insult', 'all'), ('شرموط', 'insult', 'all'), ('عاهرة', 'insult', 'all'), ('قحبة', 'insult', 'all'),
  ('منيوك', 'insult', 'all'), ('ابن الكلب', 'insult', 'all'), ('ابن الحرام', 'insult', 'all'), ('كس امك', 'insult', 'all'),
-- Urdu (auch in lateinischer Schrift)
  ('حرامی', 'insult', 'all'), ('حرامزادہ', 'insult', 'all'), ('کمینہ', 'insult', 'all'), ('بے غیرت', 'insult', 'all'), ('رنڈی', 'insult', 'all'),
  ('harami', 'insult', 'all'), ('haramzada', 'insult', 'all'), ('kamina', 'insult', 'all'), ('kanjar', 'insult', 'all'), ('randi', 'insult', 'all'),
  ('behenchod', 'insult', 'all'), ('bhenchod', 'insult', 'all'), ('madarchod', 'insult', 'all'), ('chutiya', 'insult', 'all'), ('gandu', 'insult', 'all'),
-- Indonesisch
  ('bangsat', 'insult', 'all'), ('bajingan', 'insult', 'all'), ('kontol', 'insult', 'all'), ('memek', 'insult', 'all'),
  ('ngentot', 'insult', 'all'), ('goblok', 'insult', 'all'), ('pelacur', 'insult', 'all'), ('lonte', 'insult', 'all');

-- ---------------------------------------------------------------
-- Chat: Markierung speichern
-- ---------------------------------------------------------------
alter table public.messages add column flag text check (flag in ('money', 'insult'));
create index messages_flag_idx on public.messages (created_at desc) where flag is not null;

create or replace function public.send_message(p_match uuid, p_body text)
returns setof public.messages
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  v_body  text := btrim(private.clean_text(coalesce(p_body, '')));
  v_kind  text;
  v_count integer;
  v_limit text;
begin
  perform pg_advisory_xact_lock(hashtext('chat:' || p_match::text));

  if private.chat_partner(p_match, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if btrim(private.strip_invisible(v_body)) = '' then
    raise exception 'empty_message' using errcode = 'check_violation';
  end if;
  if char_length(v_body) > 500 then
    raise exception 'message_too_long' using errcode = 'check_violation';
  end if;
  v_limit := private.message_limit(v_uid, false);
  if v_limit is not null then
    raise exception '%', v_limit using errcode = 'check_violation';
  end if;

  -- In den ersten 3 eigenen Nachrichten keine Telefonnummern, E-Mails, Links
  select count(*) into v_count from public.messages where match_id = p_match and sender_id = v_uid;
  if v_count < 3 then
    v_kind := private.contact_kind(v_body);
  end if;

  return query
    insert into public.messages (match_id, sender_id, type, body, hidden_kind, flag)
    values (p_match, v_uid, 'text', case when v_kind is null then v_body end, v_kind,
            case when v_kind is null then private.text_flag(v_body, true) end)
    returning *;
end $$;

-- ---------------------------------------------------------------
-- Profiltexte: Beleidigungen und Geldforderungen ablehnen (Mahr-Notiz nur Beleidigungen)
-- ---------------------------------------------------------------
create or replace function private.check_profile_texts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  f text;
  v text;
  fix jsonb := '{}';
begin
  foreach f in array array['first_name', 'city', 'job', 'education', 'about', 'ideal_partner'] loop
    v := to_jsonb(new) ->> f;
    if v is not null and private.clean_text(v) <> v then
      fix := fix || jsonb_build_object(f, private.clean_text(v));
    end if;
    if private.contact_kind(v) is not null then
      raise exception 'contact_not_allowed' using errcode = 'check_violation', detail = f;
    end if;
    if private.text_flag(v, false) is not null then
      raise exception 'text_not_allowed' using errcode = 'check_violation', detail = f;
    end if;
  end loop;
  if fix <> '{}' then
    new := jsonb_populate_record(new, fix);
  end if;
  return new;
end $$;

create or replace function private.check_mahr_text() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.contact_kind(new.mahr_note) is not null then
    raise exception 'contact_not_allowed' using errcode = 'check_violation', detail = 'mahr_note';
  end if;
  if private.text_flag(new.mahr_note, false) = 'insult' then
    raise exception 'text_not_allowed' using errcode = 'check_violation', detail = 'mahr_note';
  end if;
  new.mahr_note := private.clean_text(new.mahr_note);
  return new;
end $$;
