-- TEST: Chat: beide im Match können schreiben und lesen, Fremde nichts
do $$
declare w uuid := tests.complete_user('41791000401', 'female');
        m uuid := tests.complete_user('41791000402', 'male');
        x uuid := tests.complete_user('41791000403', 'male');
        mid uuid := tests.make_match(w, m);
begin
  perform tests.as_user(w);
  perform public.send_message(mid, '  Salam, wie geht es dir?  ');
  perform tests.expect_eq((select body from public.messages where match_id = mid), 'Salam, wie geht es dir?', 'Text gespeichert, Leerzeichen weg');
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 1::bigint, 'Gegenüber liest');
  perform public.send_message(mid, 'Gut, danke!');
  perform tests.as_user(x);
  perform tests.expect_eq((select count(*) from public.messages), 0::bigint, 'Fremder sieht nichts');
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, 'Hallo'), 'not_available', 'Fremder kann nicht schreiben');
  execute 'reset role';
end $$;

-- TEST: Chat: direkt in die Tabelle schreiben, ändern oder löschen geht nicht
do $$
declare w uuid := tests.complete_user('41791000411', 'female');
        m uuid := tests.complete_user('41791000412', 'male');
        mid uuid := tests.make_match(w, m);
begin
  perform tests.as_user(w);
  perform public.send_message(mid, 'Hallo');
  perform tests.expect_error(format('insert into public.messages (match_id, sender_id, body) values (%L, %L, %L)', mid, w, 'x'), 'permission denied', 'insert');
  perform tests.expect_error(format('update public.messages set body = %L where match_id = %L', 'geändert', mid), 'permission denied', 'update');
  perform tests.expect_error(format('delete from public.messages where match_id = %L', mid), 'permission denied', 'delete');
  perform tests.expect_error(format('insert into public.chat_reads (match_id, user_id) values (%L, %L)', mid, w), 'permission denied', 'Lesestand direkt');
  execute 'reset role';
end $$;

-- TEST: Chat: kein Schreiben bei wartendem, beendetem oder blockiertem Match
do $$
declare w  uuid := tests.complete_user('41791000421', 'female');
        m1 uuid := tests.complete_user('41791000422', 'male');
        m2 uuid := tests.complete_user('41791000423', 'male');
        m3 uuid := tests.complete_user('41791000424', 'male');
        a uuid := tests.make_match(w, m1, 'waiting');
        b uuid := tests.make_match(w, m2, 'ended');
        c uuid := tests.make_match(w, m3);
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.send_message(%L, %L)', a, 'Hallo'), 'not_available', 'wartend');
  perform tests.expect_error(format('select public.send_message(%L, %L)', b, 'Hallo'), 'not_available', 'beendet');
  perform public.send_message(c, 'Hallo');
  perform tests.as_user(m3);
  perform public.block_user(w);
  perform tests.expect_eq((select count(*) from public.messages where match_id = c), 0::bigint, 'nach Blockieren unsichtbar');
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.messages where match_id = c), 0::bigint, 'auch für die andere Seite');
  perform tests.expect_error(format('select public.send_message(%L, %L)', c, 'Hallo?'), 'not_available', 'blockiert');
  execute 'reset role';
end $$;

-- TEST: Chat: gesperrtes Gegenüber → kein Chat mehr
do $$
declare w uuid := tests.complete_user('41791000431', 'female');
        m uuid := tests.complete_user('41791000432', 'male');
        mid uuid := tests.make_match(w, m);
begin
  update public.profiles set account_status = 'banned' where id = m;
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, 'Hallo'), 'not_available', 'Gegenüber gesperrt');
  execute 'reset role';
end $$;

-- TEST: Chat: leere und zu lange Nachrichten, Spam-Bremse
do $$
declare w uuid := tests.complete_user('41791000441', 'female');
        m uuid := tests.complete_user('41791000442', 'male');
        mid uuid := tests.make_match(w, m);
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, '   '), 'empty_message', 'leer');
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, repeat('a', 501)), 'message_too_long', '501 Zeichen');
  perform public.send_message(mid, repeat('a', 500));
  for i in 2..20 loop perform public.send_message(mid, 'Nachricht ' || i); end loop;
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, 'Nr. 21'), 'too_many_messages', '21. Nachricht in einer Minute');
  execute 'reset role';
end $$;

-- TEST: Chat: Kontaktangaben in den ersten 3 eigenen Nachrichten ausgeblendet, danach erlaubt
do $$
declare w uuid := tests.complete_user('41791000451', 'female');
        m uuid := tests.complete_user('41791000452', 'male');
        mid uuid := tests.make_match(w, m);
        r public.messages;
begin
  perform tests.as_user(m);
  perform public.send_message(mid, 'Hallo');                     -- seine Nachrichten zählen nicht für sie
  perform tests.as_user(w);
  select * into r from public.send_message(mid, 'Meine Nummer: 079 123 45 67');
  perform tests.expect_eq(r.body, null::text, 'Text nicht gespeichert');
  perform tests.expect_eq(r.hidden_kind, 'phone', 'als Telefon markiert');
  perform public.send_message(mid, 'Wie geht es dir?');
  select * into r from public.send_message(mid, 'amina@mail.ch');
  perform tests.expect_eq(r.hidden_kind, 'email', '3. Nachricht noch geprüft');
  select * into r from public.send_message(mid, 'Meine Nummer: 079 123 45 67');
  perform tests.expect_eq(r.hidden_kind, null::text, '4. Nachricht erlaubt');
  perform tests.expect_eq(r.body, 'Meine Nummer: 079 123 45 67', '4. Nachricht gespeichert');
  execute 'reset role';
end $$;

-- TEST: Chat: Ungelesene zählen, gelesen markieren, Gelesen-Anzeige nur wenn beide sie wollen
do $$
declare w uuid := tests.complete_user('41791000461', 'female');
        m uuid := tests.complete_user('41791000462', 'male');
        mid uuid := tests.make_match(w, m);
        r record;
begin
  perform tests.as_user(m);
  perform public.send_message(mid, 'Erste');
  perform public.send_message(mid, 'Zweite');
  perform tests.as_user(w);
  select * into r from public.get_matches() where match_id = mid;
  perform tests.expect_eq(r.unread_count, 2, '2 ungelesen');
  perform tests.expect_eq(r.last_message_body, 'Zweite', 'letzte Nachricht');
  perform tests.expect_eq(r.last_from_me, false, 'vom Gegenüber');
  perform public.mark_chat_read(mid);
  perform tests.expect_eq((select unread_count from public.get_matches() where match_id = mid), 0, 'nach Lesen 0');
  perform tests.as_user(m);
  perform tests.expect_eq(public.get_partner_read(mid) is not null, true, 'er sieht «gelesen»');
  perform tests.as_user(w);
  update public.profiles set read_receipts = false where id = w;
  perform tests.as_user(m);
  perform tests.expect_eq(public.get_partner_read(mid), null::timestamptz, 'sie hat es ausgeschaltet → er sieht nichts');
  perform tests.as_user(w);
  perform tests.expect_eq(public.get_partner_read(mid), null::timestamptz, 'und sie sieht es auch nicht');
  execute 'reset role';
end $$;

-- TEST: Chat: fremde Lesestände sind unsichtbar, gelesen markieren nur im eigenen Match
do $$
declare w uuid := tests.complete_user('41791000471', 'female');
        m uuid := tests.complete_user('41791000472', 'male');
        x uuid := tests.complete_user('41791000473', 'male');
        mid uuid := tests.make_match(w, m);
begin
  perform tests.as_user(w);
  perform public.mark_chat_read(mid);
  perform tests.as_user(m);
  perform tests.expect_eq((select count(*) from public.chat_reads), 0::bigint, 'ihren Lesestand sieht er nicht direkt');
  perform tests.as_user(x);
  perform tests.expect_error(format('select public.mark_chat_read(%L)', mid), 'not_available', 'Fremder');
  perform tests.expect_error(format('select public.get_partner_read(%L)', mid), 'not_available', 'Fremder liest nichts');
  execute 'reset role';
end $$;
