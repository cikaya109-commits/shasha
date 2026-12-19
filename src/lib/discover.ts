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
  /** bezahltes Gold (nur vom Server gesetzt) */
  is_gold?: boolean;
  percent: number | null;
  topics: string[];
  rank: number;
  my_action: 'interest' | 'pass' | null;
};

export type Filters = {
  age_min?: number;
  age_max?: number;
  countries?: string[];
  marital?: string[];
  // Gold (erweiterte Filter)
  nationalities?: string[];
  children?: 'none' | 'has';
  timing?: string[];
  relocate?: string[];
  /** nur für Männer (sie sehen Frauen) */
  cover?: string[];
  /** nur für Frauen (sie sehen Männer) */
  height_min?: number;
  height_max?: number;
};

export const HEIGHT_MIN = 140;
export const HEIGHT_MAX = 220;
/** Schlüssel, die nur mit Gold gespeichert werden dürfen */
export const GOLD_FILTER_KEYS = ['nationalities', 'children', 'timing', 'relocate', 'cover', 'height_min', 'height_max'] as const;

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
  if (f.nationalities?.length) out.nationalities = [...new Set(f.nationalities)].sort();
  if (f.children === 'none' || f.children === 'has') out.children = f.children;
  if (f.timing?.length) out.timing = [...new Set(f.timing)].sort();
  if (f.relocate?.length) out.relocate = [...new Set(f.relocate)].sort();
  if (f.cover?.length) out.cover = [...new Set(f.cover)].sort();
  let hmin = clampH(f.height_min ?? HEIGHT_MIN);
  let hmax = clampH(f.height_max ?? HEIGHT_MAX);
  if (hmin > hmax) [hmin, hmax] = [hmax, hmin];
  if (hmin !== HEIGHT_MIN) out.height_min = hmin;
  if (hmax !== HEIGHT_MAX) out.height_max = hmax;
  return out;
}

/** Gold-Filter entfernen (z. B. wenn Gold abgelaufen ist) */
export function withoutGold(f: Filters): Filters {
  const out = { ...f };
  for (const k of GOLD_FILTER_KEYS) delete out[k];
  return out;
}

/** Sind Gold-Filter gesetzt? */
export function hasGoldFilters(f: Filters): boolean {
  const n = normalizeFilters(f);
  return GOLD_FILTER_KEYS.some((k) => k in n);
}

function clampH(n: number): number {
  return Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, Math.round(n)));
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

export type ServerError = 'not_available' | 'profile_incomplete' | 'account_banned' | 'invalid_filters' | 'gold_required' | 'focus_full' | 'network' | 'unknown';

export function mapServerError(message: string | undefined): ServerError {
  const m = message ?? '';
  for (const code of ['not_available', 'profile_incomplete', 'account_banned', 'invalid_filters', 'gold_required', 'focus_full'] as const) {
    if (m.includes(code)) return code;
  }
  if (/network|fetch/i.test(m)) return 'network';
  return 'unknown';
}

/** Welcher Tagesstapel: passend zum Filter oder «Ausserhalb meines Filters» */
export type Stack = 'filter' | 'outside';

export async function loadSuggestions(
  stack: Stack = 'filter',
): Promise<{ ok: true; cards: Card[]; locked: number } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc(stack === 'filter' ? 'get_daily_suggestions' : 'get_outside_suggestions');
  if (error) return { ok: false, error: mapServerError(error.message) };
  return { ok: true, ...splitLocked((data ?? []) as (Card & { locked?: boolean })[]) };
}

/**
 * Gesperrte Vorschläge (ohne Gold) kommen vom Server ohne Profildaten.
 * Die App zeigt nur die offenen Karten und zählt die gesperrten.
 */
export function splitLocked(rows: (Card & { locked?: boolean })[]): { cards: Card[]; locked: number } {
  const cards: Card[] = [];
  let locked = 0;
  for (const { locked: l, ...c } of rows) {
    if (l || !c.id) locked += 1;
    else cards.push(c);
  }
  return { cards, locked };
}

/** Gold: den zuletzt übersprungenen Vorschlag von heute zurückholen. */
export type UndoResult = { ok: true; id: string } | { ok: false; error: 'gold_required' | 'nothing_to_undo' | 'unknown' };
export function mapUndoError(message: string | undefined): 'gold_required' | 'nothing_to_undo' | 'unknown' {
  if (message?.includes('gold_required')) return 'gold_required';
  if (message?.includes('nothing_to_undo')) return 'nothing_to_undo';
  return 'unknown';
}
export async function undoLastSkip(): Promise<UndoResult> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('undo_last_skip');
  if (error) return { ok: false, error: mapUndoError(error.message) };
  return typeof data === 'string' ? { ok: true, id: data } : { ok: false, error: 'nothing_to_undo' };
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

// ---------------------------------------------------------------
// Wer hat Interesse gezeigt (Etappe 6.5): Anzahl für alle, Liste nur mit Gold
// ---------------------------------------------------------------
export type Admirer = Omit<Card, 'rank' | 'my_action'> & { liked_at: string };

export async function loadAdmirerCount(): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_admirer_count');
  return error ? null : Number(data ?? 0);
}

export async function loadAdmirers(): Promise<{ ok: true; list: Admirer[] } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('get_admirers');
  if (error) return { ok: false, error: mapServerError(error.message) };
  return { ok: true, list: (data ?? []) as Admirer[] };
}

// ---------------------------------------------------------------
// Zähler: wie viele sind gerade aktiv, wie viele passen zum Filter
// ---------------------------------------------------------------
export type Counts = { active: number; in_filter: number };

export async function loadCounts(): Promise<Counts | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_discover_counts');
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as Counts | undefined;
  return row ? { active: Number(row.active), in_filter: Number(row.in_filter) } : null;
}

/** Kurze Zusammenfassung der Filter für die Leiste oben: Alter · Länder · Zivilstand */
export function filterSummary(
  f: Filters,
  label: {
    age: (min: number, max: number) => string;
    worldwide: string;
    country: (iso: string) => string;
    countries: (n: number) => string;
    allMarital: string;
    marital: (code: string) => string;
    maritalCount: (n: number) => string;
  },
): string {
  const n = normalizeFilters(f);
  const age = label.age(n.age_min ?? AGE_MIN, n.age_max ?? AGE_MAX);
  const c = n.countries ?? [];
  const where = c.length === 0 ? label.worldwide : c.length === 1 ? label.country(c[0]) : label.countries(c.length);
  const m = n.marital ?? [];
  const status = m.length === 0 ? label.allMarital : m.length === 1 ? label.marital(m[0]) : label.maritalCount(m.length);
  return [age, where, status].join(' · ');
}
