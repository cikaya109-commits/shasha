-- TEST: Textfilter: Geldforderungen und Beleidigungen werden erkannt
do $$
begin
  perform tests.expect_eq(private.text_flag('Kannst du mir 500 Franken per Western Union schicken?', true), 'money', 'Western Union');
  perform tests.expect_eq(private.text_flag('Meine IBAN: CH93 0076 2011 6238 5295 7', false), 'money', 'IBAN');
  perform tests.expect_eq(private.text_flag('Schick mir Geld, bitte!', false), 'money', 'schick mir Geld');
  perform tests.expect_eq(private.text_flag('Envoie-moi de l''argent', false), 'money', 'französisch');
  perform tests.expect_eq(private.text_flag('Bana para gönder lütfen', false), 'money', 'türkisch');
  perform tests.expect_eq(private.text_flag('أرسل لي مال من فضلك', false), 'money', 'arabisch');
  perform tests.expect_eq(private.text_flag('Ich habe eine tolle Bitcoin-Investition für dich', true), 'money', 'Bitcoin im Chat');
  perform tests.expect_eq(private.text_flag(E'Du bist ein Arsch​loch', true), 'insult', 'Beleidigung mit unsichtbarem Zeichen');
  perform tests.expect_eq(private.text_flag('FICK DICH!!!', true), 'insult', 'Grossbuchstaben und Satzzeichen');
  perform tests.expect_eq(private.text_flag('tu es une salope', true), 'insult', 'französisch');
  perform tests.expect_eq(private.text_flag('şerefsiz adam', true), 'insult', 'türkisch');
  perform tests.expect_eq(private.text_flag('انت شرموطة', true), 'insult', 'arabisch');
  perform tests.expect_eq(private.text_flag('tum harami ho', true), 'insult', 'urdu lateinisch');
  perform tests.expect_eq(private.text_flag('dasar bajingan', true), 'insult', 'indonesisch');
end $$;

-- TEST: Textfilter: normale Texte bleiben ohne Markierung
do $$
declare t text;
begin
  foreach t in array array[
    'Ich arbeite als Informatiker bei einer Bank',
    'Am Wochenende gehe ich gerne wandern',
    'Ich bin Sportlehrer und spiele Fussball',
    'Shakespeare und Goethe lese ich gerne',
    'Ich wohne in Basel und arbeite in Zürich',
    'Ich habe in Computerlinguistik promoviert',
    'Wir sprechen über die Mahr mit unseren Familien',
    'Paris ist schön, ich war 2019 dort',
    'Mein Lieblingsessen ist Kontos Spezial-Pizza',
    'Ich mag Hunde und Katzen',
    'Rib-eye Steak esse ich nicht'
  ] loop
    perform tests.expect_eq(private.text_flag(t, false), null::text, t);
  end loop;
end $$;

-- TEST: Chat: markierte Nachricht bleibt sichtbar, Markierung gespeichert; ausgeblendete ohne Markierung
do $$
declare w uuid := tests.complete_user('41791001301', 'female');
        m uuid := tests.complete_user('41791001302', 'male');
        mid uuid := tests.make_match(w, m);
        r public.messages;
begin
  perform tests.as_user(m);
  select * into r from public.send_message(mid, 'Bitte schick mir Geld über Western Union');
  perform tests.expect_eq(r.flag, 'money', 'Geld markiert');
  perform tests.expect_eq(r.body is not null, true, 'Text bleibt sichtbar');
  select * into r from public.send_message(mid, 'Salam, wie geht es dir?');
  perform tests.expect_eq(r.flag, null::text, 'normal ohne Markierung');
  select * into r from public.send_message(mid, 'Meine IBAN ist CH93 0076 2011 6238 5295 7');
  perform tests.expect_eq(r.hidden_kind, 'phone', 'in den ersten 3 Nachrichten als Nummer ausgeblendet');
  perform tests.expect_eq(r.flag, null::text, 'ausgeblendet → keine zusätzliche Markierung');
  select * into r from public.send_message(mid, 'Du Arschloch');
  perform tests.expect_eq(r.flag, 'insult', 'Beleidigung markiert');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid and flag is not null), 2::bigint, 'Gegenüber sieht die Markierungen');
  execute 'reset role';
end $$;

-- TEST: Profil: Beleidigungen und Geldforderungen abgelehnt; Bitcoin im Beruf erlaubt; Mahr-Notiz mit Betrag erlaubt
do $$
declare w uuid := tests.complete_user('41791001311', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('update public.profiles set about = %L where id = %L', 'Alle Männer sind Arschlöcher, du Arschloch', w), 'text_not_allowed', 'Beleidigung im Profil');
  perform tests.expect_error(format('update public.profiles set about = %L where id = %L', 'Schick mir Geld über Western Union', w), 'text_not_allowed', 'Geld im Profil');
  update public.profiles set job = 'Bitcoin-Analystin' where id = w;
  perform tests.expect_eq((select job from public.profiles where id = w), 'Bitcoin-Analystin', 'Bitcoin im Beruf erlaubt');
  update public.private_details set mahr_note = 'Mahr 5000 Franken, per Überweisung' where user_id = w;
  perform tests.expect_eq((select mahr_note from public.private_details where user_id = w), 'Mahr 5000 Franken, per Überweisung', 'Mahr mit Betrag erlaubt');
  perform tests.expect_error(format('update public.private_details set mahr_note = %L where user_id = %L', 'du Hurensohn', w), 'text_not_allowed', 'Beleidigung in Mahr-Notiz');
  execute 'reset role';
end $$;

-- TEST: Textfilter: die App kann die Wortliste weder lesen noch ändern
do $$
declare w uuid := tests.complete_user('41791001321', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error('select count(*) from private.moderation_terms', 'permission denied', 'nicht lesen');
  perform tests.expect_error('select private.text_flag(''x'', true)', 'permission denied', 'Funktion nicht direkt');
  execute 'reset role';
end $$;
