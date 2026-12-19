-- TEST: Freunde einladen: eigener Code, Eingabe nur für neue Nummern, Belohnung erst nach fertigem Profil + Foto
do $$
declare inviter uuid := tests.complete_user('41791003901', 'female');
        friend uuid := tests.complete_user('41791003902', 'female');
        late uuid := tests.complete_user('41791003903', 'male');
        reused uuid := tests.complete_user('41791003904', 'male');
        guesser uuid := tests.complete_user('41791003905', 'male');
        code text;
        fcode text;
        r record;
        ex jsonb;
begin
  update auth.users set created_at = now() where created_at is null;  -- wie bei echter Anmeldung
  -- Tabellen nie direkt
  perform tests.as_user(inviter);
  perform tests.expect_error('select * from private.referrals', 'permission denied', 'Tabelle direkt: nein');
  perform tests.expect_error('select private.check_referral(gen_random_uuid())', 'permission denied', 'Prüfung direkt: nein');

  -- eigener Code, immer derselbe
  select * into r from public.get_my_invite();
  code := r.code;
  perform tests.expect_eq(code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$', true, 'Code-Format');
  perform tests.expect_eq((select g.code from public.get_my_invite() g), code, 'Code bleibt gleich');
  perform tests.expect_eq(r.rewarded_this_year, 0, 'noch keine Belohnung');
  perform tests.expect_eq(r.max_per_year, 5, 'höchstens 5');
  perform tests.expect_eq(r.reward_days, 7, '7 Tage');
  perform tests.expect_eq(public.use_invite_code(code)->>'error', 'invite_own', 'eigener Code: nein');

  -- Freundin: Foto noch nicht freigegeben → wartet
  perform tests.as_admin();
  update public.photos set moderation_status = 'pending' where user_id = friend;
  perform tests.as_user(friend);
  perform tests.expect_eq((select g.can_enter_code from public.get_my_invite() g), true, 'neu: darf Code eingeben');
  perform tests.expect_eq(public.use_invite_code('XXXX-YYYY')->>'error', 'invite_invalid', 'falscher Code');
  perform tests.expect_eq(public.use_invite_code(lower(replace(code, '-', ' ')))->>'ok', 'true', 'Code angenommen (klein, mit Leerzeichen)');
  perform tests.expect_eq(public.use_invite_code(code)->>'error', 'invite_already', 'zweimal: nein');
  select * into r from public.get_my_invite();
  perform tests.expect_eq(r.was_invited, true, 'eingeladen');
  perform tests.expect_eq(r.can_enter_code, false, 'kein zweiter Code');
  perform tests.as_admin();
  perform tests.expect_eq((select is_gold from public.profiles where id = inviter), false, 'noch kein Gold ohne Foto');
  perform tests.expect_eq((select is_gold from public.profiles where id = friend), false, 'eingeladene Person bekommt nichts');
  perform tests.as_user(friend);

  -- gegenseitig: Einladerin gibt Code der Freundin ein → nein
  fcode := (select g.code from public.get_my_invite() g);
  perform tests.as_user(inviter);
  perform tests.expect_eq(public.use_invite_code(fcode)->>'error', 'invite_own', 'gegenseitig: nein');

  -- Foto freigegeben → Einladerin bekommt 7 Tage Gold
  perform tests.as_admin();
  update public.photos set moderation_status = 'approved' where user_id = friend;
  perform tests.expect_eq((select status from private.referrals where invitee_id = friend), 'rewarded', 'belohnt');
  perform tests.expect_eq((select is_gold from public.profiles where id = inviter), true, 'Einladerin: Gold an');
  perform tests.expect_eq((select until from private.gift_gold where user_id = inviter)
                          between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour', true, '7 Tage');
  perform tests.expect_eq((select is_gold from public.profiles where id = friend), false, 'Freundin: weiterhin kein Gold');
  perform tests.as_user(inviter);
  perform tests.expect_eq((select g.rewarded_this_year from public.get_my_invite() g), 1, 'Zähler 1');
  perform tests.expect_eq((select gold_status from public.get_plan()), 'gift', 'Plan: Geschenk-Gold');

  -- zu spät (Konto älter als 7 Tage)
  perform tests.as_admin();
  update auth.users set created_at = now() - interval '8 days' where id = late;
  perform tests.as_user(late);
  perform tests.expect_eq((select g.can_enter_code from public.get_my_invite() g), false, 'alt: keine Eingabe');
  perform tests.expect_eq(public.use_invite_code(code)->>'error', 'invite_too_late', 'nach 7 Tagen: nein');

  -- Nummer war früher schon hier (gelöschtes Konto) → zählt nicht
  perform tests.as_admin();
  update private.seen_phones set first_seen = now() - interval '200 days'
   where phone_hash = private.strike_hash('41791003904');
  perform tests.as_user(reused);
  perform tests.expect_eq(public.use_invite_code(code)->>'error', 'invite_not_new', 'alte Nummer: nein');
  perform tests.expect_eq((select count(*) from public.get_my_invite() g where g.was_invited), 0::bigint, 'nichts gespeichert');

  -- Erraten: nach 10 Versuchen pro Stunde gesperrt (Zähler bleibt, weil Fehler als Antwort kommen)
  perform tests.as_user(guesser);
  for i in 1..10 loop
    perform public.use_invite_code('ZZZZ-ZZZ' || i::text);
  end loop;
  perform tests.expect_error(format('select public.use_invite_code(%L)', code), 'too_many_attempts', '11. Versuch gesperrt');

  -- Daten-Export
  perform tests.as_user(inviter);
  ex := public.export_my_data();
  perform tests.expect_eq(ex->'invite'->>'code', code, 'Export: eigener Code');
  perform tests.expect_eq((ex->'invite'->>'rewarded_total')::int, 1, 'Export: Belohnungen');

  perform tests.as_anon();
  perform tests.expect_error('select * from public.get_my_invite()', 'permission denied', 'Besucher: kein Code');
  perform tests.expect_error(format('select public.use_invite_code(%L)', code), 'permission denied', 'Besucher: keine Eingabe');
  perform tests.as_admin();
  execute 'reset role';
end $$;

-- TEST: Freunde einladen: höchstens 5 Belohnungen im Jahr, Gold hinten angehängt, Ablauf nach 60 Tagen, ausgeschaltet
do $$
declare inviter uuid := tests.complete_user('41791003911', 'male');
        code text;
        f uuid;
        u0 timestamptz;
        pend uuid := tests.complete_user('41791003920', 'male');
begin
  perform tests.as_admin();
  perform public.apply_subscription(inviter, 'gold_1m', 'app_store', 'active', now() + interval '10 days', true);
  perform tests.as_user(inviter);
  code := (select g.code from public.get_my_invite() g);

  for i in 1..6 loop
    perform tests.as_admin();
    f := tests.complete_user('4179100391' || (i + 1)::text || '0', 'male');
    update auth.users set created_at = now() where id = f;
    perform tests.as_user(f);
    perform tests.expect_eq(public.use_invite_code(code)->>'ok', 'true', 'Einladung ' || i);
  end loop;
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from private.referrals where inviter_id = inviter and status = 'rewarded'), 5::bigint, '5 belohnt');
  perform tests.expect_eq((select count(*) from private.referrals where inviter_id = inviter and status = 'capped'), 1::bigint, '6. ohne Belohnung');
  -- 5 × 7 Tage nach dem laufenden Abo (10 Tage)
  u0 := (select until from private.gift_gold where user_id = inviter);
  perform tests.expect_eq(u0 between now() + interval '44 days 23 hours' and now() + interval '45 days 1 hour', true, 'nach dem Abo angehängt');

  -- Foto nie freigegeben → nach 60 Tagen verfällt die Einladung
  update auth.users set created_at = now() where id = pend;
  update public.photos set moderation_status = 'pending' where user_id = pend;   -- Foto noch nicht freigegeben
  perform tests.as_user(pend);
  perform tests.expect_eq(public.use_invite_code(code)->>'ok', 'true', 'Code ohne freigegebenes Foto angenommen');
  perform tests.as_admin();
  perform private.referral_tick();
  perform tests.expect_eq((select status from private.referrals where invitee_id = pend), 'pending', 'wartet noch');
  update private.referrals set created_at = now() - interval '61 days' where invitee_id = pend;
  perform private.referral_tick();
  perform tests.expect_eq((select status from private.referrals where invitee_id = pend), 'expired', 'nach 60 Tagen verfallen');

  -- Ausschalter
  update public.app_config set value = 'false' where key = 'invite_enabled';
  f := tests.complete_user('41791003930', 'male');
  update auth.users set created_at = now() where id = f;
  perform tests.as_user(f);
  perform tests.expect_eq(public.use_invite_code(code)->>'error', 'invite_off', 'ausgeschaltet');
  perform tests.as_admin();
  execute 'reset role';
end $$;

-- TEST: Hinweis «Freunde einladen»: erst nach 7 Tagen und 3 Aktivtagen, ohne Gold, höchstens 2-mal mit 14 Tagen Abstand
do $$
declare u uuid := tests.complete_user('41791003951', 'female');
        g uuid := tests.complete_user('41791003952', 'female');
        d uuid := tests.complete_user('41791003953', 'female');
begin
  -- Aktivtag: einmal pro Tag
  perform tests.as_user(u);
  perform public.note_app_open();
  perform public.note_app_open();
  perform tests.as_admin();
  perform tests.expect_eq((select count(*) from private.app_days where user_id = u), 1::bigint, 'ein Tag pro Tag');

  perform tests.as_user(u);
  perform tests.expect_eq(public.take_invite_nudge(), false, 'neu: noch nicht');
  perform tests.as_admin();
  update auth.users set created_at = now() - interval '8 days' where id in (u, g, d);
  perform tests.as_user(u);
  perform tests.expect_eq(public.take_invite_nudge(), false, 'nur 1 Aktivtag: nicht');
  perform tests.as_admin();
  insert into private.app_days (user_id, day)
  select x, current_date - k from unnest(array[u, g, d]) x, generate_series(1, 3) k on conflict do nothing;

  perform tests.as_user(u);
  perform tests.expect_eq(public.take_invite_nudge(), true, 'erstes Mal zeigen');
  perform tests.expect_eq(public.take_invite_nudge(), false, 'nicht gleich nochmals');
  perform tests.as_admin();
  update private.invite_nudges set last_shown_at = now() - interval '15 days' where user_id = u;
  perform tests.as_user(u);
  perform tests.expect_eq(public.take_invite_nudge(), true, 'zweites Mal nach 14 Tagen');
  perform tests.as_admin();
  update private.invite_nudges set last_shown_at = now() - interval '30 days' where user_id = u;
  perform tests.as_user(u);
  perform tests.expect_eq(public.take_invite_nudge(), false, 'nie ein drittes Mal');

  -- mit Gold: nein
  perform tests.as_admin();
  perform public.apply_subscription(g, 'gold_1m', 'app_store', 'active', now() + interval '10 days', true);
  perform tests.as_user(g);
  perform tests.expect_eq(public.take_invite_nudge(), false, 'Gold: nicht');

  -- «Freunde einladen» angetippt → nie wieder
  perform tests.as_user(d);
  perform public.invite_nudge_done();
  perform tests.expect_eq(public.take_invite_nudge(), false, 'erledigt: nie wieder');

  perform tests.as_anon();
  perform tests.expect_error('select public.take_invite_nudge()', 'permission denied', 'Besucher: nein');
  perform tests.as_admin();
  execute 'reset role';
end $$;
