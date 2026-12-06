-- Etappe 2.5: Werte-Fragebogen
-- * value_questions: die 10 Fragen (Texte stehen in der App, hier nur Thema und Anzahl Antworten)
-- * value_answers: eigene Antwort, akzeptierte Antworten, Wichtigkeit – privat (Glaubensangaben!)
-- * value_match(): Übereinstimmung genau nach SPEC; nur für Serverfunktionen, nie direkt für die App

create type public.value_importance as enum ('low', 'important', 'very_important', 'dealbreaker');

create table public.value_questions (
  id           smallint primary key check (id between 1 and 50),
  topic        text not null unique check (topic ~ '^[a-z_]+$'),
  category     text not null check (category in ('faith', 'family', 'roles', 'future', 'lifestyle', 'communication')),
  option_count smallint not null check (option_count between 2 and 6),
  active       boolean not null default true
);

insert into public.value_questions (id, topic, category, option_count) values
  (1, 'prayer', 'faith', 4),
  (2, 'denomination', 'faith', 4),
  (3, 'children', 'family', 4),
  (4, 'living', 'family', 4),
  (5, 'work_family', 'roles', 4),
  (6, 'household', 'roles', 4),
  (7, 'future_place', 'future', 4),
  (8, 'education', 'future', 4),
  (9, 'mixed_company', 'lifestyle', 4),
  (10, 'conflict', 'communication', 4);

create table public.value_answers (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  question_id smallint not null references public.value_questions (id),
  answer      smallint not null check (answer >= 0),
  accepted    smallint[] not null check (cardinality(accepted) >= 1),
  importance  public.value_importance not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- Antworten müssen zur Frage passen (Nummern innerhalb der Antwortmöglichkeiten, keine Doppelten)
create function public.check_value_answer() returns trigger
language plpgsql set search_path = '' as $$
declare v_count smallint;
begin
  select option_count into v_count from public.value_questions where id = new.question_id and active;
  if v_count is null then raise exception 'invalid_question'; end if;
  if new.answer >= v_count then raise exception 'invalid_answer'; end if;
  if exists (select 1 from unnest(new.accepted) a where a < 0 or a >= v_count)
     or cardinality(new.accepted) <> (select count(distinct a) from unnest(new.accepted) a) then
    raise exception 'invalid_accepted';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger value_answers_check before insert or update on public.value_answers
  for each row execute function public.check_value_answer();

alter table public.value_questions enable row level security;
alter table public.value_answers enable row level security;

create policy value_questions_read on public.value_questions for select to authenticated using (true);

create policy value_answers_select_own on public.value_answers for select to authenticated using (user_id = (select auth.uid()));
create policy value_answers_insert_own on public.value_answers for insert to authenticated with check (user_id = (select auth.uid()));
create policy value_answers_update_own on public.value_answers for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy value_answers_delete_own on public.value_answers for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.value_questions, public.value_answers from anon, authenticated;
grant select on public.value_questions to authenticated;
grant select, insert, delete on public.value_answers to authenticated;
grant update (answer, accepted, importance) on public.value_answers to authenticated;

-- ---------------------------------------------------------------
-- Übereinstimmung nach SPEC
--   Gewicht: wenig 1, wichtig 10, sehr wichtig 50, Dealbreaker 50
--   A-Wert = Gewichte von A, wo Bs Antwort in As Akzeptierten liegt / alle Gewichte von A
--   Ergebnis = Wurzel(A-Wert × B-Wert), gerundet in Prozent
--   Nur gemeinsam beantwortete Fragen; unter 5 → kein Prozentwert
--   Dealbreaker ohne Treffer → ausgeschlossen (in beide Richtungen)
--   Themen = Fragen, bei denen beide die Antwort des anderen akzeptieren
-- ---------------------------------------------------------------
create function public.value_weight(p public.value_importance) returns integer
language sql immutable set search_path = '' as $$
  select case p when 'low' then 1 when 'important' then 10 else 50 end;
$$;

create function public.value_match(p_a uuid, p_b uuid)
returns table (percent integer, excluded boolean, topics text[], common integer)
language sql stable security definer set search_path = '' as $$
  with pairs as (
    select q.topic,
           public.value_weight(a.importance) as wa,
           public.value_weight(b.importance) as wb,
           b.answer = any(a.accepted) as a_ok,
           a.answer = any(b.accepted) as b_ok,
           a.importance = 'dealbreaker' as a_db,
           b.importance = 'dealbreaker' as b_db
      from public.value_answers a
      join public.value_answers b on b.question_id = a.question_id and b.user_id = p_b
      join public.value_questions q on q.id = a.question_id and q.active
     where a.user_id = p_a
  ), agg as (
    select count(*)::integer as n,
           coalesce(sum(wa) filter (where a_ok), 0)::numeric / nullif(sum(wa), 0) as sa,
           coalesce(sum(wb) filter (where b_ok), 0)::numeric / nullif(sum(wb), 0) as sb,
           coalesce(bool_or((a_db and not a_ok) or (b_db and not b_ok)), false) as excl,
           coalesce(array_agg(topic order by topic) filter (where a_ok and b_ok), '{}') as t
      from pairs
  )
  select case when n >= 5 then round(sqrt(sa * sb) * 100)::integer end,
         excl,
         case when n >= 5 then t else '{}'::text[] end,
         n
    from agg;
$$;

-- Nur Serverfunktionen (Etappe 3: Vorschläge) dürfen das berechnen; die App nie direkt,
-- damit niemand durch Ausprobieren Antworten anderer erraten kann.
revoke all on function public.value_match(uuid, uuid) from public, anon, authenticated;
revoke all on function public.value_weight(public.value_importance) from public, anon;
