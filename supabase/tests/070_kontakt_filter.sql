-- TEST: Kontakt-Erkennung: Telefonnummern, E-Mails, Links
do $$
begin
  perform tests.expect_eq(private.contact_kind('Ruf mich an: 079 123 45 67'), 'phone', 'Handynummer CH');
  perform tests.expect_eq(private.contact_kind('+41 79 123 45 67'), 'phone', 'mit Vorwahl');
  perform tests.expect_eq(private.contact_kind('0049-170-1234567'), 'phone', 'mit Strichen');
  perform tests.expect_eq(private.contact_kind('٠٧٩١٢٣٤٥٦٧'), 'phone', 'arabische Ziffern');
  perform tests.expect_eq(private.contact_kind('amina@mail.ch'), 'email', 'E-Mail');
  perform tests.expect_eq(private.contact_kind('amina (at) gmail (dot) com'), 'email', 'verschleierte E-Mail');
  perform tests.expect_eq(private.contact_kind('www.meinprofil.ch'), 'link', 'www');
  perform tests.expect_eq(private.contact_kind('https://x.y/abc'), 'link', 'https');
  perform tests.expect_eq(private.contact_kind('schreib mir auf instagram.com'), 'link', 'Domain');
  perform tests.expect_eq(private.contact_kind('Insta: @amina_92'), 'link', 'Profilname');
  perform tests.expect_eq(private.contact_kind('wa.me/41791234567'), 'link', 'WhatsApp-Link');
end $$;

-- TEST: Kontakt-Erkennung: normale Texte bleiben erlaubt
do $$
begin
  perform tests.expect_eq(private.contact_kind('Ich bin 30 Jahre alt, 1.80 m gross und habe 2 Kinder.'), null::text, 'Zahlen im Satz');
  perform tests.expect_eq(private.contact_kind('Studium 2010-2015 in Zürich'), null::text, 'Jahre');
  perform tests.expect_eq(private.contact_kind('Geboren am 12.03.1990'), null::text, 'Datum');
  perform tests.expect_eq(private.contact_kind('Familie, Glaube und Humor, z.B. Wandern usw.'), null::text, 'Abkürzungen');
  perform tests.expect_eq(private.contact_kind('Ingenieur bei der SBB'), null::text, 'Beruf');
  perform tests.expect_eq(private.contact_kind(null), null::text, 'leer');
end $$;

-- TEST: Profiltexte mit Kontaktangaben werden abgelehnt
do $$
declare w uuid := tests.complete_user('41791000301', 'female');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('update public.profiles set about = %L where id = %L', 'Schreib mir: 079 123 45 67, ich freue mich', w), 'contact_not_allowed', 'Über mich');
  perform tests.expect_error(format('update public.profiles set ideal_partner = %L where id = %L', 'Melde dich unter amina@mail.ch', w), 'contact_not_allowed', 'Idealer Partner');
  perform tests.expect_error(format('update public.profiles set job = %L where id = %L', 'www.firma.ch', w), 'contact_not_allowed', 'Beruf');
  perform tests.expect_error(format('update public.profiles set first_name = %L where id = %L', '@amina_92', w), 'contact_not_allowed', 'Vorname');
  perform tests.expect_error(format('update public.private_details set mahr_note = %L where user_id = %L', 'Fragen an +41 79 123 45 67', w), 'contact_not_allowed', 'Mahr');
  update public.profiles set about = 'Ich bin herzlich, offen und suche etwas Ernsthaftes.' where id = w;
  perform tests.expect_eq((select about from public.profiles where id = w), 'Ich bin herzlich, offen und suche etwas Ernsthaftes.', 'normaler Text gespeichert');
  execute 'reset role';
end $$;
