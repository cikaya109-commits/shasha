-- TEST: Gold verschenken: Code nur vom Server, einmal einlösbar, hinten angehängt, Gold endet danach
do $$
declare buyer uuid := tests.complete_user('41791003801', 'female');
        friend uuid := tests.complete_user('41791003802', 'male');
        other uuid := tests.complete_user('41791003803', 'male');
        c1 text;
        c3 text;
        u1 timestamptz;
        u2 timestamptz;
        r record;
        ex jsonb;
begin
  -- App darf keinen Code anlegen
  perform tests.as_user(buyer);
  perform tests.expect_error(format('select public.record_gift_purchase(%L, %L, %L, %L)', buyer, 'tx-x', 'ch.unickat.shayra.gift.1m', 'app_store'),
                             'permission denied', 'App legt keinen Code an');
  perform tests.expect_error('select * from private.gold_gifts', 'permission denied', 'Tabelle direkt: nein');

  -- Server nach bestätigtem Kauf
  perform tests.as_admin();
  c1 := public.record_gift_purchase(buyer, 'tx-1', 'ch.unickat.shayra.gift.1m', 'app_store');
  perform tests.expect_eq(c1 ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$', true, 'Code-Format');
  perform tests.expect_eq(public.record_gift_purchase(buyer, 'tx-1', 'ch.unickat.shayra.gift.1m', 'app_store'), c1, 'gleicher Kauf → gleicher Code');
  c3 := public.record_gift_purchase(buyer, 'tx-3', 'ch.unickat.shayra.gift.3m', 'play_store');
  perform tests.expect_eq(c1 <> c3, true, 'neuer Kauf → neuer Code');
  perform tests.expect_error(format('select public.record_gift_purchase(%L, %L, %L, %L)', buyer, 'tx-9', 'ch.unickat.shayra.gold.1m', 'app_store'),
                             'not_a_gift', 'Abo ist kein Geschenk');

  -- Käuferin sieht ihre Codes, andere nicht
  perform tests.as_user(buyer);
  perform tests.expect_eq((select count(*) from public.get_my_gifts()), 2::bigint, 'eigene Geschenke');
  perform tests.as_user(friend);
  perform tests.expect_eq((select count(*) from public.get_my_gifts()), 0::bigint, 'fremde Geschenke unsichtbar');

  -- Einlösen (Kleinbuchstaben und ohne Striche gehen auch)
  u1 := (public.redeem_gift(lower(replace(c1, '-', '')))->>'until')::timestamptz;
  perform tests.expect_eq(u1 between now() + interval '27 days' and now() + interval '32 days', true, '1 Monat Gold');
  perform tests.expect_eq((select is_gold from public.profiles where id = friend), true, 'Gold an');
  select * into r from public.get_plan();
  perform tests.expect_eq(r.gold_status, 'gift', 'Status Geschenk');
  perform tests.expect_eq(r.will_renew, false, 'verlängert sich nicht');

  -- nochmals: nein; andere Person: nein
  perform tests.expect_eq(public.redeem_gift(c1)->>'error', 'gift_used', 'zweimal: nein');
  perform tests.as_user(other);
  perform tests.expect_eq(public.redeem_gift(c1)->>'error', 'gift_used', 'schon eingelöst');
  perform tests.expect_eq(public.redeem_gift('AAAA-BBBB-CCCC')->>'error', 'gift_invalid', 'falscher Code');

  -- zweites Geschenk wird hinten angehängt
  perform tests.as_user(friend);
  u2 := (public.redeem_gift(c3)->>'until')::timestamptz;
  perform tests.expect_eq(u2 = u1 + interval '3 months', true, '3 Monate hinten angehängt');
  perform tests.as_user(buyer);
  perform tests.expect_eq((select count(*) from public.get_my_gifts() where redeemed), 2::bigint, 'Käuferin sieht: eingelöst');

  ex := public.export_my_data();
  perform tests.expect_eq(jsonb_array_length(ex->'gold_gifts_bought'), 2, 'Daten-Export Käuferin');
  perform tests.expect_eq(ex->'gold_gifts_bought'->0 ? 'code', false, 'Export ohne Code');

  -- Abo kommt dazu und endet wieder: Geschenk-Gold bleibt
  perform tests.as_admin();
  perform public.apply_subscription(friend, 'gold_1m', 'app_store', 'active', now() + interval '10 days', true);
  perform public.clear_subscription(friend);
  perform tests.expect_eq((select is_gold from public.profiles where id = friend), true, 'Abo weg, Geschenk läuft weiter');

  -- Geschenk abgelaufen → Gold weg (stündliche Prüfung)
  update private.gift_gold set until = now() - interval '1 minute' where user_id = friend;
  perform private.gold_expire_tick();
  perform tests.expect_eq((select is_gold from public.profiles where id = friend), false, 'abgelaufen: kein Gold');
  execute 'reset role';
end $$;

-- TEST: Gold verschenken: nach laufendem Abo, Testkäufe nur für Testkonten, Rückerstattung, Ablauf, Erraten gesperrt
do $$
declare buyer uuid := tests.complete_user('41791003811', 'female');
        subbed uuid := tests.complete_user('41791003812', 'male');
        guesser uuid := tests.complete_user('41791003813', 'male');
        tester uuid := tests.complete_user('41791003814', 'male');
        c text;
        sb text;
        refunded text;
        old text;
        v_until timestamptz;
begin
  perform tests.as_admin();
  update public.profiles set is_tester = true where id = tester;
  perform public.apply_subscription(subbed, 'gold_1m', 'app_store', 'active', now() + interval '20 days', true);
  c := public.record_gift_purchase(buyer, 'tx-a', 'ch.unickat.shayra.gift.1m', 'app_store');
  sb := public.record_gift_purchase(buyer, 'tx-sb', 'ch.unickat.shayra.gift.1m', 'app_store', true);
  refunded := public.record_gift_purchase(buyer, 'tx-r', 'ch.unickat.shayra.gift.3m', 'play_store');
  old := public.record_gift_purchase(buyer, 'tx-old', 'ch.unickat.shayra.gift.1m', 'app_store');
  update private.gold_gifts set valid_until = now() - interval '1 day' where transaction_id = 'tx-old';
  perform tests.expect_eq(public.void_gift('tx-r'), true, 'Rückerstattung: ungültig');

  -- Abo läuft noch 20 Tage → Geschenk beginnt danach
  perform tests.as_user(subbed);
  v_until := (public.redeem_gift(c)->>'until')::timestamptz;
  perform tests.expect_eq(v_until > now() + interval '45 days', true, 'nach dem Abo angehängt');
  perform tests.expect_eq((select gold_until from public.get_plan()) = v_until, true, 'Plan zeigt das spätere Ende');

  perform tests.expect_eq(public.redeem_gift(sb)->>'error', 'gift_test_only', 'Testkauf: normales Konto nein');
  perform tests.expect_eq(public.redeem_gift(refunded)->>'error', 'gift_invalid', 'erstattet: nein');
  perform tests.expect_eq(public.redeem_gift(old)->>'error', 'gift_expired', 'nach 12 Monaten: nein');
  perform tests.as_user(tester);
  perform tests.expect_eq((public.redeem_gift(sb)->>'until')::timestamptz > now(), true, 'Testkauf: Testkonto ja');

  -- Erraten: nach 10 Versuchen pro Stunde gesperrt
  perform tests.as_user(guesser);
  for i in 1..10 loop
    perform public.redeem_gift('ZZZZ-ZZZZ-ZZZ' || i::text);
  end loop;
  perform tests.expect_error(format('select public.redeem_gift(%L)', old), 'too_many_attempts', '11. Versuch gesperrt');

  perform tests.as_anon();
  perform tests.expect_error(format('select public.redeem_gift(%L)', c), 'permission denied', 'Besucher: nein');
  perform tests.as_admin();
  execute 'reset role';
end $$;
