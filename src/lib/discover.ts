/**
 * Entdecken: Tagesvorschläge, Interesse, Überspringen, Filter.
 * Alles läuft über Serverfunktionen; die App liest nie fremde Profile direkt.
 */
import type { Gender } from '@/theme/tokens';

import { supabase } from './supabase';
import type { MARITAL, RELOCATE, TIMING, COVER, INCOME } from './profile';

export type Card = {
  id: string;
  first_name: string;
  age: number;
  city: string | null;
  country: string | null;
  nationality: string | null;
  job: string | null;
  education: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  marital_status: (typeof MARITAL)[number] | null;
  children: number | null;
  marriage_timing: (typeof TIMING)[number] | null;
  relocate: (typeof RELOCATE)[number] | null;
  languages: string[];
  about: string | null;
  ideal_partner: string | null;
  cover: (typeof COVER)[number] | null;
  income_range: (typeof INCOME)[number] | null;
  verified_level: number;
  is_new: boolean;
  is_demo: boolean;
  percent: number | null;
  topics: string[];
  rank: number;
  my_action: 'interest' | 'pass' | null;
};

export type Filters = { age_min?: number; age_max?: number; countries?: string[]; marital?: string[] };

export const AGE_MIN = 18;
export const AGE_MAX = 99;

/** Die erste noch nicht bewertete Karte (oder -1, wenn alle bewertet sind). */
export function currentIndex(cards: Card[]): number {
  return cards.findIndex((c) => c.my_action === null);
}

/** Karte lokal als bewertet markieren (bis zum nächsten Laden). */
export function markRated(cards: Card[], id: string, action: 'interest' | 'pass'): Card[] {
  return cards.map((c) => (c.id === id ? { ...c, my_action: action } : c));
}

/** Filter für den Server aufbereiten: Standardwerte weglassen, Alter in Grenzen halten. */
export function normalizeFilters(f: Filters): Filters {
  const out: Filters = {};
  let min = clamp(f.age_min ?? AGE_MIN);
  let max = clamp(f.age_max ?? AGE_MAX);
  if (min > max) [min, max] = [max, min];
  if (min !== AGE_MIN) out.age_min = min;
  if (max !== AGE_MAX) out.age_max = max;
  if (f.countries?.length) out.countries = [...new Set(f.countries)].sort();
  if (f.marital?.length) out.marital = [...new Set(f.marital)].sort();
  return out;
}

function clamp(n: number): number {
  return Math.min(AGE_MAX, Math.max(AGE_MIN, Math.round(n)));
}

/** Sind irgendwelche Filter aktiv? */
export function hasFilters(f: Filters): boolean {
  return Object.keys(normalizeFilters(f)).length > 0;
}

/** Für die Anzeige von Zivilstand usw.: Karten zeigen immer das andere Geschlecht. */
export function cardGender(viewer: Gender): Gender {
  return viewer === 'female' ? 'male' : 'female';
}

export type ServerError = 'not_available' | 'profile_incomplete' | 'account_banned' | 'invalid_filters' | 'network' | 'unknown';

export function mapServerError(message: string | undefined): ServerError {
  const m = message ?? '';
  for (const code of ['not_available', 'profile_incomplete', 'account_banned', 'invalid_filters'] as const) {
    if (m.includes(code)) return code;
  }
  if (/network|fetch/i.test(m)) return 'network';
  return 'unknown';
}

export async function loadSuggestions(): Promise<{ ok: true; cards: Card[] } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('get_daily_suggestions');
  if (error) return { ok: false, error: mapServerError(error.message) };
  return { ok: true, cards: (data ?? []) as Card[] };
}

export async function expressInterest(id: string): Promise<{ ok: true; matched: boolean; matchId: string | null } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('express_interest', { p_to: id });
  if (error) return { ok: false, error: mapServerError(error.message) };
  const row = (Array.isArray(data) ? data[0] : data) as { matched: boolean; match_id: string | null } | undefined;
  return { ok: true, matched: !!row?.matched, matchId: row?.match_id ?? null };
}

export async function skipProfile(id: string): Promise<{ ok: true } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { error } = await supabase.rpc('skip_profile', { p_to: id });
  return error ? { ok: false, error: mapServerError(error.message) } : { ok: true };
}

export async function loadFilters(userId: string): Promise<Filters> {
  if (!supabase) return {};
  const { data } = await supabase.from('profiles').select('discovery_filters').eq('id', userId).maybeSingle();
  return ((data?.discovery_filters as Filters | null) ?? {}) as Filters;
}

export async function saveFilters(f: Filters): Promise<{ ok: true; filters: Filters } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('set_discovery_filters', { p_filters: normalizeFilters(f) });
  if (error) return { ok: false, error: mapServerError(error.message) };
  return { ok: true, filters: (data ?? {}) as Filters };
}
