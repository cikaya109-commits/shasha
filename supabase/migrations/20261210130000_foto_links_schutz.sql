-- Sicherheits-Check Etappe 3, offene Punkte: Foto-Links begrenzen
-- * Zähler pro Person und Aktion in festen Zeitfenstern (z. B. Minute, Tag)
-- * Nur die Serverfunktionen (Server-Rolle) zählen; die App kann den Zähler weder lesen noch ändern.

create table private.rate_limits (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  action       text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (user_id, action, window_start)
);

-- Einen Aufruf zählen. true = erlaubt, false = Grenze erreicht (dann wird nicht weitergezählt).
create function public.rate_limit_hit(p_user uuid, p_action text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  if p_user is null or p_limit < 1 or p_window_seconds < 1 then return false; end if;
  insert into private.rate_limits (user_id, action, window_start, hits)
  values (p_user, p_action || ':' || p_window_seconds, v_start, 1)
  on conflict (user_id, action, window_start) do update
    set hits = private.rate_limits.hits + 1
    where private.rate_limits.hits < p_limit
  returning hits into v_hits;
  -- Alte Fenster gelegentlich wegräumen (älter als 2 Tage)
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits is not null;
end $$;

revoke all on function public.rate_limit_hit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(uuid, text, integer, integer) to service_role;
