-- TEST: Vertrauens-Bonus: verifizierte Profile kommen weiter nach vorne; abschaltbar; kein Bonus für Gold
do $$
declare w  uuid := tests.complete_user('41791004701', 'female');
        m1 uuid := tests.complete_user('41791004702', 'male');
        m2 uuid := tests.complete_user('41791004703', 'male');
        r  int;
begin
  perform tests.as_admin();
  -- Bonus im Test so gross, dass der Zufall (0–20) die Reihenfolge nicht umdrehen kann
  insert into public.app_config (key, value) values ('verified_bonus', '100'::jsonb)
  on conflict (key) do update set value = excluded.value;
  update public.profiles set verified_level = 1 where id = m2;
  update public.profiles set is_gold = true where id = m1;
  for r in 1..5 loop
    delete from public.daily_suggestions where user_id = w;
    perform private.fill_suggestions(w, 'filter');
    perform tests.expect_eq((select suggested_id from public.daily_suggestions where user_id = w order by rank limit 1), m2, 'verifiziert zuerst (Gold zählt nicht)');
  end loop;
  -- ausgeschaltet: beide kommen vor
  update public.app_config set value = '0'::jsonb where key = 'verified_bonus';
  delete from public.daily_suggestions where user_id = w;
  perform private.fill_suggestions(w, 'filter');
  perform tests.expect_eq((select count(*) from public.daily_suggestions where user_id = w)::int, 2, 'beide vorgeschlagen');
  update public.app_config set value = '10'::jsonb where key = 'verified_bonus';
end $$;
