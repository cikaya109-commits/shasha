/**
 * Wohnort aus der Ortsliste (GeoNames). Gesucht wird nur im gewählten Wohnland;
 * der Server prüft beim Speichern noch einmal, dass Ort und Land zusammenpassen.
 */
import { supabase } from './supabase';

export type PlaceOption = { id: number; name: string; region: string | null };

export const CITY_MIN_CHARS = 2;

/** Darf gesucht werden? (Land gewählt, mindestens 2 Zeichen) */
export function canSearchCity(country: string | null | undefined, query: string): boolean {
  return !!country && /^[A-Z]{2}$/.test(country) && query.trim().length >= CITY_MIN_CHARS;
}

/** Ort mit Region, wenn die Region anders heisst (z. B. «Zürich» bleibt «Zürich»). */
export function placeLabel(p: PlaceOption): string {
  return p.region && p.region !== p.name ? `${p.name}, ${p.region}` : p.name;
}

/** Muss der Wohnort (neu) aus der Liste gewählt werden? */
export function cityNeedsChoice(cityId: number | null | undefined): boolean {
  return cityId == null;
}

export async function searchPlaces(country: string, query: string): Promise<PlaceOption[] | null> {
  if (!supabase || !canSearchCity(country, query)) return [];
  const { data, error } = await supabase.rpc('search_places', { p_country: country, p_query: query.trim().slice(0, 60) });
  if (error) return null;
  return (data ?? []) as PlaceOption[];
}
