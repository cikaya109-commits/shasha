-- TEST: Filter: unsichtbare Zeichen und besondere Leerzeichen helfen nicht mehr
do $$
begin
  perform tests.expect_eq(private.contact_kind(E'079​123​45​67'), 'phone', 'Null-Breite-Zeichen');
  perform tests.expect_eq(private.contact_kind(E'079 123 45 67'), 'phone', 'geschütztes Leerzeichen');
  perform tests.expect_eq(private.contact_kind(E'0⁠7⁠9⁠ 123 45 67'), 'phone', 'Wortverbinder');
  perform tests.expect_eq(private.contact_kind(E'amina‍@gmail.com'), 'email', 'E-Mail mit ZWJ');
  perform tests.expect_eq(private.contact_kind(E'www‌.example.com'), 'link', 'Link mit ZWNJ');
end $$;

-- TEST: Filter: einfache Umschreibungen werden erkannt
do $$
begin
  perform tests.expect_eq(private.contact_kind('amina at gmail dot com'), 'email', 'at … dot');
  perform tests.expect_eq(private.contact_kind('amina punkt meier at bluewin punkt ch'), 'email', 'at … punkt');
  perform tests.expect_eq(private.contact_kind('schreib mir auf gmail: amina.meier'), 'email', 'Anbieter genannt');
  perform tests.expect_eq(private.contact_kind('insta: amina'), 'link', 'insta:');
  perform tests.expect_eq(private.contact_kind('snap amina92'), 'link', 'snap name');
  perform tests.expect_eq(private.contact_kind('amina_92 auf Instagram'), 'link', 'name auf Instagram');
  perform tests.expect_eq(private.contact_kind('telegram @ amina92'), 'link', 'telegram @');
  perform tests.expect_eq(private.contact_kind('null sieben neun eins zwei drei vier fünf sechs sieben'), 'phone', 'Ziffern als Wörter (de)');
  perform tests.expect_eq(private.contact_kind('zero seven nine one two three four five'), 'phone', 'Ziffern als Wörter (en)');
  perform tests.expect_eq(private.contact_kind('sıfır yedi dokuz bir iki üç dört beş'), 'phone', 'Ziffern als Wörter (tr)');
  perform tests.expect_eq(private.contact_kind('O79 l23 45 67'), 'phone', 'O und l statt 0 und 1');
end $$;

-- TEST: Filter: normale Texte bleiben erlaubt (auch nach der Erweiterung)
do $$
declare t text;
begin
  foreach t in array array[
    'Ich arbeite von 2010-2015 in Zürich und bin 1990 geboren, 2015 in Bern',
    'Mein Outlook aufs Leben ist positiv',
    'Ich nutze kein Instagram und kein Snapchat',
    'Instagram ist mir nicht wichtig',
    'Ich habe ein Kind und zwei Geschwister, drei Neffen',
    'Signal: ich antworte meistens abends',
    'Wir treffen uns am 12.03.2025 um 14 Uhr',
    'Ich war 2 Jahre in Tunis',
    'Bir iki gün sonra görüşürüz',
    'Ich lebe mit 2 Katzen, 1 Hund und oft 3 Gästen',
    'Ich bin oil-frei und liebe Olivenöl 100%',
    E'میں‌آپ سے ملنا چاہتا ہوں',
    E'👨‍👩‍👧 Familie ist mir wichtig ❤️'
  ] loop
    perform tests.expect_eq(private.contact_kind(t), null::text, t);
  end loop;
end $$;

-- TEST: Chat: unsichtbare Zeichen werden entfernt, Nachricht nur aus unsichtbaren Zeichen ist leer
do $$
declare w uuid := tests.complete_user('41791000701', 'female');
        m uuid := tests.complete_user('41791000702', 'male');
        mid uuid := tests.make_match(w, m);
        r public.messages;
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, E'​​⁠'), 'empty_message', 'nur unsichtbar');
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, E'‌️ '), 'empty_message', 'nur ZWNJ/Variante');
  select * into r from public.send_message(mid, E'Salam​ ‮amina');
  perform tests.expect_eq(r.body, 'Salam amina', 'gespeichert ohne unsichtbare Zeichen');
  select * into r from public.send_message(mid, E'Meine Nummer 079​123​45​67');
  perform tests.expect_eq(r.hidden_kind, 'phone', 'versteckte Nummer erkannt');
  select * into r from public.send_message(mid, E'👨‍👩‍👧');
  perform tests.expect_eq(r.body, E'👨‍👩‍👧', 'Emoji-Familie bleibt ganz');
  execute 'reset role';
end $$;

-- TEST: Profil: unsichtbare Zeichen werden beim Speichern entfernt, versteckte Nummer abgelehnt
do $$
declare w uuid := tests.complete_user('41791000711', 'female');
begin
  perform tests.as_user(w);
  update public.profiles set about = E'Ich​ liebe‮ Bücher' where id = w;
  perform tests.expect_eq((select about from public.profiles where id = w), 'Ich liebe Bücher', 'bereinigt');
  perform tests.expect_error(format('update public.profiles set about = %L where id = %L', E'Ruf an: 079​123​45​67', w), 'contact_not_allowed', 'versteckte Nummer');
  execute 'reset role';
end $$;

-- TEST: Chat: Tagesgrenze 500 Nachrichten in 24 Stunden
do $$
declare w uuid := tests.complete_user('41791000721', 'female');
        m uuid := tests.complete_user('41791000722', 'male');
        mid uuid := tests.make_match(w, m);
begin
  insert into public.messages (match_id, sender_id, type, body, created_at)
    select mid, w, 'text', 'x', clock_timestamp() - make_interval(mins => 5 + i) from generate_series(1, 499) i;
  perform tests.as_user(w);
  perform public.send_message(mid, 'Nummer 500');
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, 'Nummer 501'), 'daily_limit', '501. Nachricht');
  perform tests.as_user(m);
  perform public.send_message(mid, 'Gegenüber darf weiter');
  execute 'reset role';
end $$;
