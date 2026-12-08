-- TEST: Fokus: das 4. Gespräch bleibt wartend und rückt nach, sobald bei beiden ein Platz frei ist
do $$
declare w  uuid := tests.complete_user('41791001701', 'female');
        m1 uuid := tests.complete_user('41791001702', 'male');
        m2 uuid := tests.complete_user('41791001703', 'male');
        m3 uuid := tests.complete_user('41791001704', 'male');
        m4 uuid := tests.complete_user('41791001705', 'male');
        m5 uuid := tests.complete_user('41791001706', 'male');
        a1 uuid; a2 uuid; a3 uuid; w4 uuid; w5 uuid;
begin
  a1 := tests.make_match(w, m1);
  a2 := tests.make_match(w, m2);
  a3 := tests.make_match(w, m3);
  w4 := tests.make_match(w, m4);
  w5 := tests.make_match(w, m5);
  -- im Test entstehen alle im selben Moment: w4 ausdrücklich älter machen
  update public.matches set created_at = now() - interval '1 minute' where id = w4;
  perform tests.expect_eq((select status from public.matches where id = a3), 'active', '3. Gespräch aktiv');
  perform tests.expect_eq((select status from public.matches where id = w4), 'waiting', '4. Gespräch wartet');
  perform tests.expect_eq((select status from public.matches where id = w5), 'waiting', '5. Gespräch wartet');
  perform tests.expect_eq((select active_since is null from public.matches where id = w4), true, 'wartend ohne Startzeit');

  -- Wartend: niemand kann schreiben oder lesen
  perform tests.as_user(m4);
  perform tests.expect_error(format('select public.send_message(%L, %L)', w4, 'Salam'), 'not_available', 'wartend: kein Schreiben');
  perform tests.expect_eq((select status from public.get_matches() where match_id = w4), 'waiting', 'm4 sieht «wartet»');

  -- w beendet ein Gespräch → der älteste wartende rückt nach
  perform tests.as_user(w);
  perform public.end_conversation(a1);
  execute 'reset role';
  perform tests.expect_eq((select status from public.matches where id = w4), 'active', 'ältester wartender rückt nach');
  perform tests.expect_eq((select active_since is not null from public.matches where id = w4), true, 'Startzeit gesetzt');
  perform tests.expect_eq((select status from public.matches where id = w5), 'waiting', 'nächster wartet weiter');

  -- Blockieren macht ebenfalls Platz
  perform tests.as_user(w);
  perform public.block_user(m2);
  execute 'reset role';
  perform tests.expect_eq((select status from public.matches where id = w5), 'active', 'nach Blockieren rückt der nächste nach');
end $$;

-- TEST: Fokus: Nachrücken nur, wenn auch beim Gegenüber Platz ist; Grenze aus app_config
do $$
declare w  uuid := tests.complete_user('41791001711', 'female');
        m  uuid := tests.complete_user('41791001712', 'male');
        x1 uuid := tests.complete_user('41791001713', 'female');
        x2 uuid := tests.complete_user('41791001714', 'female');
        x3 uuid := tests.complete_user('41791001715', 'female');
        y1 uuid := tests.complete_user('41791001716', 'male');
        y2 uuid := tests.complete_user('41791001717', 'male');
        y3 uuid := tests.complete_user('41791001718', 'male');
        wm uuid; wy1 uuid;
begin
  -- m hat 3 aktive, w hat 3 aktive
  perform tests.make_match(m, x1); perform tests.make_match(m, x2); perform tests.make_match(m, x3);
  wy1 := tests.make_match(w, y1); perform tests.make_match(w, y2); perform tests.make_match(w, y3);
  wm := tests.make_match(w, m);
  perform tests.expect_eq((select status from public.matches where id = wm), 'waiting', 'beide voll → wartet');

  -- bei w wird ein Platz frei, bei m nicht → wartet weiter
  perform tests.as_user(w);
  perform public.end_conversation(wy1);
  execute 'reset role';
  perform tests.expect_eq((select status from public.matches where id = wm), 'waiting', 'm hat keinen Platz → wartet weiter');

  -- Grenze auf 4 erhöht → beim nächsten Durchlauf aktiv
  update public.app_config set value = '4' where key = 'max_active_conversations';
  perform private.focus_tick();
  perform tests.expect_eq((select status from public.matches where id = wm), 'active', 'höhere Grenze aus app_config wirkt');
end $$;

-- TEST: Fokus: freundlich beenden – Abschiedsnachricht, 7 Tage nur lesen, danach weg; nur Beteiligte
do $$
declare w  uuid := tests.complete_user('41791001721', 'female');
        m  uuid := tests.complete_user('41791001722', 'male');
        s  uuid := tests.complete_user('41791001723', 'female');
        mid uuid := tests.make_match(w, m);
        r record;
begin
  perform tests.as_user(w);
  perform public.send_message(mid, 'Salam, wie geht es dir?');
  perform tests.as_user(s);
  perform tests.expect_error(format('select public.end_conversation(%L)', mid), 'not_available', 'Fremde können nicht beenden');

  perform tests.as_user(m);
  perform public.end_conversation(mid);
  perform tests.expect_error(format('select public.end_conversation(%L)', mid), 'not_available', 'nicht zweimal');

  perform tests.as_user(w);
  select * into r from public.get_matches() where match_id = mid;
  perform tests.expect_eq(r.status, 'ended', 'w sieht «beendet»');
  perform tests.expect_eq(r.end_reason, 'friendly', 'Grund freundlich');
  perform tests.expect_eq(r.ended_by_me, false, 'von m beendet');
  perform tests.expect_eq(r.last_message_farewell, true, 'letzte Nachricht ist der Abschied');
  perform tests.expect_eq(r.ends_at is null, true, 'kein Stille-Ende mehr');
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 2::bigint, 'w kann den Verlauf lesen');
  perform tests.expect_eq((select body is null and farewell from public.messages where match_id = mid and sender_id = m), true, 'Abschied ohne Text');
  perform tests.expect_eq(public.get_inbox_count(), 1, 'Abschied zählt als ungelesen');
  perform public.mark_chat_read(mid);
  perform tests.expect_eq(public.get_inbox_count(), 0, 'nach dem Lesen 0');
  perform tests.expect_error(format('select public.send_message(%L, %L)', mid, 'Warum?'), 'not_available', 'kein Schreiben nach dem Ende');
  perform tests.as_user(m);
  perform tests.expect_eq((select ended_by_me from public.get_matches() where match_id = mid), true, 'm hat beendet');
  perform tests.as_user(s);
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 0::bigint, 'Fremde lesen nichts');

  -- nach 7 Tagen verschwindet es
  execute 'reset role';
  update public.matches set ended_at = now() - interval '8 days' where id = mid;
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.get_matches() where match_id = mid), 0::bigint, 'nach 7 Tagen nicht mehr in der Liste');
  perform tests.expect_eq((select count(*) from public.messages where match_id = mid), 0::bigint, 'nach 7 Tagen nicht mehr lesbar');
end $$;

-- TEST: Fokus: wartendes Gespräch beenden; blockiertes Gespräch bleibt sofort unsichtbar
do $$
declare w  uuid := tests.complete_user('41791001731', 'female');
        m  uuid := tests.complete_user('41791001732', 'male');
        k  uuid := tests.complete_user('41791001733', 'male');
        wid uuid := tests.make_match(w, m, 'waiting');
        bid uuid := tests.make_match(w, k);
begin
  perform tests.as_user(m);
  perform public.end_conversation(wid);
  perform tests.as_user(w);
  perform tests.expect_eq((select last_message_farewell from public.get_matches() where match_id = wid), true, 'wartend beendet: Abschied sichtbar');

  perform tests.as_user(w);
  perform public.send_message(bid, 'Salam');
  execute 'reset role';
  perform tests.as_user(k);
  perform public.block_user(w);
  perform tests.as_user(w);
  perform tests.expect_eq((select count(*) from public.get_matches() where match_id = bid), 0::bigint, 'blockiert: sofort weg');
  perform tests.expect_eq((select count(*) from public.messages where match_id = bid), 0::bigint, 'blockiert: nicht lesbar');
end $$;

-- TEST: Fokus: Stille – Erinnerung nach 11 Tagen, neue Nachricht setzt zurück, Ende nach 14 Tagen
do $$
declare w  uuid := tests.complete_user('41791001741', 'female');
        m  uuid := tests.complete_user('41791001742', 'male');
        mid uuid := tests.make_match(w, m);
        res jsonb;
begin
  insert into public.push_tokens (user_id, token, platform, language) values
    (w, 'ExponentPushToken[fokusfokusfokus001]', 'ios', 'de'),
    (m, 'ExponentPushToken[fokusfokusfokus002]', 'ios', 'de');

  -- 10 Tage still: nichts
  update public.matches set active_since = now() - interval '10 days', created_at = now() - interval '10 days' where id = mid;
  res := private.focus_tick();
  perform tests.expect_eq((select reminded_at is null from public.matches where id = mid), true, '10 Tage: keine Erinnerung');

  -- 11 Tage still: Erinnerung an beide
  update public.matches set active_since = now() - interval '11 days 1 hour', created_at = now() - interval '11 days 1 hour' where id = mid;
  perform private.focus_tick();
  perform tests.expect_eq((select reminded_at is not null from public.matches where id = mid), true, '11 Tage: Erinnerung');
  perform tests.expect_eq((select count(*) from private.push_outbox where match_id = mid and kind = 'reminder'), 2::bigint, 'Erinnerung an beide');
  perform private.focus_tick();
  perform tests.expect_eq((select count(*) from private.push_outbox where match_id = mid and kind = 'reminder'), 2::bigint, 'nur einmal erinnert');

  -- Erinnerung ist erst 1 Tag alt → auch nach 14 Tagen Stille noch nicht beenden
  update public.matches set active_since = now() - interval '15 days', created_at = now() - interval '15 days',
                            reminded_at = now() - interval '1 day' where id = mid;
  perform private.focus_tick();
  perform tests.expect_eq((select status from public.matches where id = mid), 'active', 'Erinnerung zu frisch → noch aktiv');

  -- Neue Nachricht setzt die Uhr zurück
  perform tests.as_user(w);
  perform public.send_message(mid, 'Bist du noch da?');
  execute 'reset role';
  update public.matches set reminded_at = now() - interval '4 days' where id = mid;
  perform private.focus_tick();
  perform tests.expect_eq((select status from public.matches where id = mid), 'active', 'nach neuer Nachricht aktiv');
  perform tests.as_user(w);
  perform tests.expect_eq((select ends_at > now() + interval '13 days' from public.get_matches() where match_id = mid), true, 'Ende 14 Tage nach letzter Nachricht');
  execute 'reset role';

  -- 14 Tage still nach der Nachricht, Erinnerung danach und 3 Tage alt → beendet
  update public.messages set created_at = now() - interval '14 days 2 hours' where match_id = mid;
  update public.matches set reminded_at = now() - interval '3 days' where id = mid;
  res := private.focus_tick();
  perform tests.expect_eq((select status from public.matches where id = mid), 'ended', '14 Tage Stille → beendet');
  perform tests.expect_eq((select end_reason from public.matches where id = mid), 'silence', 'Grund Stille');
  perform tests.expect_eq((select count(*) from private.push_outbox where match_id = mid and kind = 'silence'), 2::bigint, 'beide benachrichtigt');
  perform tests.as_user(m);
  perform tests.expect_eq((select end_reason from public.get_matches() where match_id = mid), 'silence', 'noch 7 Tage lesbar');
end $$;

-- TEST: Fokus: Benachrichtigungen – wartender Match, nachgerückt, freundlich beendet
do $$
declare w  uuid := tests.complete_user('41791001751', 'female');
        m  uuid := tests.complete_user('41791001752', 'male');
        y1 uuid := tests.complete_user('41791001753', 'male');
        y2 uuid := tests.complete_user('41791001754', 'male');
        y3 uuid := tests.complete_user('41791001755', 'male');
        a1 uuid; wm uuid;
begin
  insert into public.push_tokens (user_id, token, platform, language) values
    (w, 'ExponentPushToken[fokusfokusfokus011]', 'ios', 'de'),
    (m, 'ExponentPushToken[fokusfokusfokus012]', 'ios', 'de');
  a1 := tests.make_match(w, y1); perform tests.make_match(w, y2); perform tests.make_match(w, y3);
  wm := tests.make_match(w, m);
  perform tests.expect_eq(private.queue_push(m, wm, 'match', w, null), true, 'wartender Match darf benachrichtigen');
  perform tests.expect_eq(private.queue_push(m, wm, 'message', w, 'x'), false, 'wartend: keine Nachricht');

  perform tests.as_user(w);
  perform public.end_conversation(a1);
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where match_id = wm and kind = 'open'), 2::bigint, '«jetzt offen» an beide');

  perform tests.as_user(m);
  perform public.end_conversation(wm);
  execute 'reset role';
  perform tests.expect_eq((select count(*) from private.push_outbox where match_id = wm and kind = 'ended' and recipient_id = w), 1::bigint, '«beendet» an w');
  perform tests.expect_eq((select count(*) from private.push_outbox where match_id = wm and kind = 'message'), 0::bigint, 'Abschied ohne «neue Nachricht»');
  perform tests.expect_eq(private.queue_push(w, wm, 'message', m, 'x'), false, 'beendet: keine Nachricht mehr');
end $$;

-- TEST: Fokus: die App kann Matches nicht selbst ändern und die Prüfung nicht auslösen
do $$
declare w  uuid := tests.complete_user('41791001761', 'female');
        m  uuid := tests.complete_user('41791001762', 'male');
        mid uuid := tests.make_match(w, m, 'waiting');
begin
  perform tests.as_user(w);
  perform tests.expect_error(format('update public.matches set status = %L where id = %L', 'active', mid), 'permission denied', 'kein direktes Ändern');
  perform tests.expect_error('select private.focus_tick()', 'permission denied', 'Prüfung nur Server');
  perform tests.expect_error('select private.focus_fill()', 'permission denied', 'Nachrücken nur Server');
  perform tests.expect_error(format('insert into public.messages (match_id, sender_id, farewell) values (%L, %L, true)', mid, w), 'permission denied', 'kein eigener Abschied');
end $$;
