-- TEST: Gold-Abzeichen: Karten zeigen bezahltes Gold; Gratis-Ghost zählt nicht; gesperrte Karten bleiben leer
do $$
declare w  uuid := tests.complete_user('41791003601', 'female');
        m1 uuid := tests.complete_user('41791003602', 'male');
        m2 uuid := tests.complete_user('41791003603', 'male');
        mid uuid;
begin
  perform tests.as_admin();
  perform public.apply_subscription(m1, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);

  -- Entdecken: Gold-Mann hat is_gold, der andere nicht
  perform tests.as_user(w);
  perform tests.expect_eq((select is_gold from public.get_daily_suggestions() where id = m1), true, 'Entdecken: Gold sichtbar');
  perform tests.expect_eq((select is_gold from public.get_daily_suggestions() where id = m2), false, 'Entdecken: ohne Gold');
  perform tests.expect_eq((select count(*) from public.get_daily_suggestions() where locked and is_gold is not null), 0::bigint, 'gesperrte Karten: kein Gold-Wert');

  -- Gratis-Ghost (Frau in CH) ist kein Gold
  perform tests.as_user(m2);
  perform tests.expect_eq((select is_gold from public.get_daily_suggestions() where id = w), false, 'Frau ohne Abo: kein Gold');

  -- Wer hat Interesse (w braucht Gold) und Matches
  perform tests.suggested(m1);
  perform tests.as_user(m1); perform public.express_interest(w);
  perform tests.as_admin();
  perform public.apply_subscription(w, 'gold_1m', 'app_store', 'active', now() + interval '30 days', true);
  perform tests.as_user(w);
  perform tests.expect_eq((select is_gold from public.get_admirers() where id = m1), true, 'Interesse-Liste: Gold sichtbar');
  perform tests.as_admin();
  mid := tests.make_match(w, m2);
  perform tests.as_user(m2);
  perform tests.expect_eq((select is_gold from public.get_matches() where match_id = mid), true, 'Matches: Gold sichtbar');

  -- Gold endet → Abzeichen weg
  perform tests.as_admin();
  perform public.apply_subscription(w, 'gold_1m', 'app_store', 'expired', now() - interval '1 day', false);
  perform tests.as_user(m2);
  perform tests.expect_eq((select is_gold from public.get_matches() where match_id = mid), false, 'Gold abgelaufen: kein Abzeichen');
  execute 'reset role';
end $$;
