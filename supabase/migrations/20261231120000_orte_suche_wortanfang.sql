-- Ortssuche genauer: nur Treffer am Wortanfang (z. B. «zur» findet «Zürich»
-- und «Bad Zurzach», aber nicht Orte, deren fremdsprachiger Name «zur» mitten
-- im Wort enthält). Reihenfolge: Name beginnt mit Suche, dann ein Wort im Namen,
-- dann andere Schreibweisen; jeweils grössere Orte zuerst.
create or replace function public.search_places(p_country text, p_query text)
returns table (id integer, name text, region text)
language plpgsql stable security definer set search_path = '' as $$
declare
  q text := private.place_key(p_query);
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  if p_country is null or p_country !~ '^[A-Z]{2}$' or char_length(q) < 2 or char_length(q) > 60 then
    return;
  end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select pl.id, pl.name, pl.region
      from public.places pl
     where pl.country = p_country
       and (' ' || translate(pl.search, '-()/''', '     ')) like '% ' || q || '%'
     order by (private.place_key(pl.name) like q || '%') desc,
              ((' ' || translate(private.place_key(pl.name), '-()/''', '     ')) like '% ' || q || '%') desc,
              pl.population desc, pl.name
     limit 20;
end;
$$;

revoke all on function public.search_places(text, text) from public, anon;
grant execute on function public.search_places(text, text) to authenticated;
