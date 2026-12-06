-- Etappe 4.1: Nachrichten
-- Grundsatz: Schreiben nur über send_message() (prüft Match, Länge, Tempo, Kontaktangaben).
-- Lesen direkt aus der Tabelle (für Echtzeit), aber nur die zwei Personen eines aktiven Matches.
-- «Gelesen» liegt in einer eigenen Tabelle und ist nur über Funktionen sichtbar,
-- damit die Einstellung «Gelesen-Anzeige aus» nicht umgangen werden kann.

-- ---------------------------------------------------------------
-- Einstellung: Gelesen-Anzeige (wer sie ausschaltet, sieht sie auch bei anderen nicht)
-- ---------------------------------------------------------------
alter table public.profiles add column read_receipts boolean not null default true;
grant update (read_receipts) on public.profiles to authenticated;

-- ---------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------
create type public.message_type as enum ('text', 'voice');

create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.matches (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  type        public.message_type not null default 'text',
  body        text,
  hidden_kind text check (hidden_kind in ('phone', 'email', 'link')),  -- ausgeblendet (erste 3 Nachrichten)
  audio_path  text,
  duration_s  smallint,
  created_at  timestamptz not null default clock_timestamp(),  -- genaue Reihenfolge
  check (
    (type = 'text' and audio_path is null and duration_s is null and (
       (hidden_kind is null and body is not null and char_length(body) between 1 and 500)
    or (hidden_kind is not null and body is null)))
    or
    (type = 'voice' and body is null and hidden_kind is null and audio_path is not null and duration_s between 1 and 60)
  )
);
create index messages_match_idx on public.messages (match_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, created_at desc);

-- Bis wann jede Person einen Chat gelesen hat
create table public.chat_reads (
  match_id     uuid not null references public.matches (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

-- Darf diese Person in diesem Match chatten? (Teilnehmer, aktiv, nicht blockiert, beide aktiv)
create function private.chat_partner(p_match uuid, p_uid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when m.user_a = p_uid then m.user_b else m.user_a end
    from public.matches m
    join public.profiles me    on me.id = p_uid and me.account_status = 'active'
    join public.profiles other on other.id = case when m.user_a = p_uid then m.user_b else m.user_a end
                              and other.account_status = 'active'
   where m.id = p_match
     and p_uid in (m.user_a, m.user_b)
     and m.status = 'active' and m.unmatched_at is null
     and not exists (select 1 from public.blocks b
                      where (b.blocker_id = m.user_a and b.blocked_id = m.user_b)
                         or (b.blocker_id = m.user_b and b.blocked_id = m.user_a))
$$;
revoke all on function private.chat_partner(uuid, uuid) from public, anon;
grant execute on function private.chat_partner(uuid, uuid) to authenticated;

alter table public.messages   enable row level security;
alter table public.chat_reads enable row level security;

create policy "Nachrichten im eigenen aktiven Match lesen" on public.messages
  for select to authenticated
  using (private.chat_partner(match_id, (select auth.uid())) is not null);

create policy "eigene Lesestände lesen" on public.chat_reads
  for select to authenticated using (user_id = (select auth.uid()));

-- Nur lesen; Schreiben ausschliesslich über die Funktionen unten
revoke all on public.messages, public.chat_reads from anon, authenticated;
grant select on public.messages, public.chat_reads to authenticated;

-- Echtzeit für neue Nachrichten (prüft dieselbe Leseregel)
alter publication supabase_realtime add table public.messages;

-- ---------------------------------------------------------------
-- Nachricht senden
-- ---------------------------------------------------------------
create function public.send_message(p_match uuid, p_body text)
returns setof public.messages
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  v_body  text := btrim(coalesce(p_body, ''));
  v_kind  text;
  v_count integer;
begin
  -- Gleichzeitige Nachrichten im selben Chat nacheinander zählen
  perform pg_advisory_xact_lock(hashtext('chat:' || p_match::text));

  if private.chat_partner(p_match, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if v_body = '' then
    raise exception 'empty_message' using errcode = 'check_violation';
  end if;
  if char_length(v_body) > 500 then
    raise exception 'message_too_long' using errcode = 'check_violation';
  end if;
  -- Bremse gegen Spam: höchstens 20 Nachrichten pro Minute
  if (select count(*) from public.messages
       where sender_id = v_uid and created_at > clock_timestamp() - interval '1 minute') >= 20 then
    raise exception 'too_many_messages' using errcode = 'check_violation';
  end if;

  -- In den ersten 3 eigenen Nachrichten keine Telefonnummern, E-Mails, Links
  select count(*) into v_count from public.messages where match_id = p_match and sender_id = v_uid;
  if v_count < 3 then
    v_kind := private.contact_kind(v_body);
  end if;

  return query
    insert into public.messages (match_id, sender_id, type, body, hidden_kind)
    values (p_match, v_uid, 'text', case when v_kind is null then v_body end, v_kind)
    returning *;
end $$;

-- ---------------------------------------------------------------
-- Chat als gelesen markieren
-- ---------------------------------------------------------------
create function public.mark_chat_read(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_active_user();
begin
  if private.chat_partner(p_match, v_uid) is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  insert into public.chat_reads (match_id, user_id, last_read_at) values (p_match, v_uid, clock_timestamp())
  on conflict (match_id, user_id) do update set last_read_at = excluded.last_read_at;
end $$;

-- Bis wann hat das Gegenüber gelesen? Nur wenn beide die Anzeige eingeschaltet haben.
create function public.get_partner_read(p_match uuid) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_active_user();
  v_other uuid := private.chat_partner(p_match, v_uid);
begin
  if v_other is null then
    raise exception 'not_available' using errcode = 'check_violation';
  end if;
  if not (select read_receipts from public.profiles where id = v_uid)
     or not (select read_receipts from public.profiles where id = v_other) then
    return null;
  end if;
  return (select last_read_at from public.chat_reads where match_id = p_match and user_id = v_other);
end $$;

-- ---------------------------------------------------------------
-- get_matches: zusätzlich letzte Nachricht und Zahl der ungelesenen
-- ---------------------------------------------------------------
drop function public.get_matches();

create function public.get_matches()
returns table (
  match_id uuid, status text, matched_at timestamptz,
  id uuid, first_name text, age integer, city text, country text, nationality text,
  job text, education text, height_cm smallint, weight_kg smallint,
  marital_status public.marital_status, children smallint,
  marriage_timing public.marriage_timing, relocate public.relocate, languages text[],
  about text, ideal_partner text, cover public.cover, income_range text,
  verified_level smallint, is_new boolean, is_demo boolean,
  percent integer, topics text[],
  last_message_at timestamptz, last_message_type public.message_type, last_message_body text,
  last_message_hidden boolean, last_from_me boolean, unread_count integer
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_active_user();
begin
  return query
    select m.id, m.status, m.created_at, k.*,
           lm.created_at, lm.type, lm.body, lm.hidden_kind is not null, lm.sender_id = v_uid,
           (select count(*)::integer from public.messages u
             where u.match_id = m.id and u.sender_id <> v_uid
               and u.created_at > coalesce((select r.last_read_at from public.chat_reads r
                                             where r.match_id = m.id and r.user_id = v_uid), '-infinity'))
      from public.matches m
      cross join lateral (select case when m.user_a = v_uid then m.user_b else m.user_a end as other) o
      join public.profiles c on c.id = o.other and c.account_status = 'active'
      join lateral private.cards(v_uid, array[o.other]) k on true
      left join lateral (select x.created_at, x.type, x.body, x.hidden_kind, x.sender_id
                           from public.messages x where x.match_id = m.id
                          order by x.created_at desc limit 1) lm on true
     where v_uid in (m.user_a, m.user_b)
       and m.status <> 'ended' and m.unmatched_at is null
       and not exists (select 1 from public.blocks b
                        where (b.blocker_id = v_uid and b.blocked_id = o.other)
                           or (b.blocker_id = o.other and b.blocked_id = v_uid))
     order by coalesce(lm.created_at, m.created_at) desc;
end $$;

revoke all on function public.send_message(uuid, text) from public, anon;
revoke all on function public.mark_chat_read(uuid) from public, anon;
revoke all on function public.get_partner_read(uuid) from public, anon;
revoke all on function public.get_matches() from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;
grant execute on function public.mark_chat_read(uuid) to authenticated;
grant execute on function public.get_partner_read(uuid) to authenticated;
grant execute on function public.get_matches() to authenticated;
