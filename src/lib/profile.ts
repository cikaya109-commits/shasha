/**
 * Profilangaben: Auswahlmöglichkeiten, Pflichtfeld-Regel und Speichern.
 * Die Pflichtfeld-Regel ist dieselbe wie in der Datenbank
 * (public.profile_missing_fields) – beide werden getestet.
 */
import type { Gender } from '@/theme/tokens';

import { supabase } from './supabase';

export const MARITAL = ['single', 'divorced', 'widowed'] as const;
export const TIMING = ['within_6_months', 'within_1_year', 'within_2_years', 'not_sure'] as const;
export const RELOCATE = ['yes', 'maybe', 'no'] as const;
export const COVER = ['none', 'hijab', 'niqab'] as const;
export const INCOME = ['under_3k', '3k_5k', '5k_8k', '8k_12k', 'over_12k'] as const;

export type Profile = {
  id: string;
  gender: Gender;
  first_name: string | null;
  nationality: string | null;
  country: string | null;
  city: string | null;
  /** Ort aus der Ortsliste (GeoNames-ID); muss im Wohnland liegen (prüft der Server) */
  city_id: number | null;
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
  /** Fotos für Vorschläge scharf zeigen (Unschärfe abgeschaltet) */
  show_photos_unblurred: boolean;
  read_receipts: boolean;
  calls_allowed?: boolean;
  push_enabled: boolean;
  push_preview: boolean;
  /** Tägliche Erinnerung «Deine Vorschläge für heute sind da» (Standard an) */
  daily_reminder?: boolean;
  eid_greeting?: boolean;
  comeback_reminder?: boolean;
  companion_hints?: boolean;
  /** Selbst gewählte Pause: unsichtbar für alle, keine neuen Vorschläge, Chats bleiben */
  is_paused: boolean;
  /** Löschung beantragt (null = normal) */
  deletion_requested_at: string | null;
  /** Neuanmeldung nach einer Sperre: Warnung «letzte Chance» */
  last_chance: boolean;
  last_chance_seen_at: string | null;
  /** Gesetzt, wenn das Konto nach Meldungen pausiert ist, bis die Moderation prüft (nur Server) */
  review_paused_at: string | null;
  /** 1 = Ausweis + Selfie geprüft (setzt nur der Server) */
  verified_level?: number;
  /** Anzahl Fotos, die nicht abgelehnt wurden (nur in der App berechnet) */
  photo_count: number;
};

/** Felder, die der Profil-Assistent bearbeiten darf (entspricht den Datenbank-Rechten). */
export type ProfilePatch = Partial<Omit<Profile, 'id' | 'gender' | 'photo_count' | 'review_paused_at' | 'verified_level'>>;

export const TEXT_MAX = 500;
export const ABOUT_MIN = 20;
export const MAX_LANGUAGES = 10;
export const HEIGHT = { min: 120, max: 230 };
export const WEIGHT = { min: 30, max: 250 };
export const CHILDREN_MAX = 20;

const blank = (s: string | null | undefined) => !s || s.trim() === '';

/** Welche Pflichtfelder fehlen noch? Reihenfolge wie in der Datenbank. */
export function missingFields(p: Omit<Profile, 'id' | 'gender'>): string[] {
  const m: string[] = [];
  if (blank(p.first_name)) m.push('first_name');
  if (!p.nationality) m.push('nationality');
  if (!p.country) m.push('country');
  if (blank(p.city)) m.push('city');
  if (blank(p.job)) m.push('job');
  if (blank(p.education)) m.push('education');
  if (p.height_cm == null) m.push('height_cm');
  if (!p.marital_status) m.push('marital_status');
  if (p.children == null) m.push('children');
  if (!p.marriage_timing) m.push('marriage_timing');
  if (!p.relocate) m.push('relocate');
  if (!p.languages || p.languages.length === 0) m.push('languages');
  if (!p.about || p.about.trim().length < ABOUT_MIN) m.push('about');
  if (!p.photo_count || p.photo_count < 1) m.push('photos');
  return m;
}

export const isComplete = (p: Omit<Profile, 'id' | 'gender'>) => missingFields(p).length === 0;

/** Ganze Zahl innerhalb der Grenzen, sonst null («leer» ist erlaubt → undefined). */
export function parseIntInRange(input: string, min: number, max: number): number | null | undefined {
  const v = input.trim();
  if (v === '') return undefined;
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

/** Sprache an- oder abwählen, höchstens 10. */
export function toggleLanguage(list: string[], code: string): string[] {
  if (list.includes(code)) return list.filter((c) => c !== code);
  if (list.length >= MAX_LANGUAGES) return list;
  return [...list, code];
}

/** Felder, die nur ein Geschlecht hat, für das andere leeren. */
export function cleanForGender(patch: ProfilePatch, gender: Gender): ProfilePatch {
  const out = { ...patch };
  if (gender === 'male') delete out.cover;
  if (gender === 'female') delete out.income_range;
  return out;
}

const COLUMNS =
  'id, gender, first_name, nationality, country, city, city_id, job, education, height_cm, weight_kg, marital_status, children, marriage_timing, relocate, languages, about, ideal_partner, cover, income_range, show_photos_unblurred, read_receipts, calls_allowed, push_enabled, push_preview, daily_reminder, eid_greeting, comeback_reminder, companion_hints, is_paused, deletion_requested_at, last_chance, last_chance_seen_at, review_paused_at, verified_level';

export async function loadMyProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const [{ data }, { count }] = await Promise.all([
    supabase.from('profiles').select(COLUMNS).eq('id', userId).maybeSingle(),
    supabase.from('photos').select('id', { count: 'exact', head: true }).eq('user_id', userId).neq('moderation_status', 'rejected'),
  ]);
  if (!data) return null;
  return { ...(data as Omit<Profile, 'photo_count'>), photo_count: count ?? 0 };
}

/**
 * Ergebnis beim Speichern: 'contact' = Telefon/E-Mail/Link abgelehnt,
 * 'text' = Beleidigung oder Geldforderung abgelehnt (Server).
 */
export type SaveResult = 'ok' | 'contact' | 'text' | 'city' | 'error';

export function toSaveResult(error: { message?: string } | null): SaveResult {
  if (!error) return 'ok';
  const m = error.message ?? '';
  if (m.includes('contact_not_allowed')) return 'contact';
  if (m.includes('text_not_allowed')) return 'text';
  if (m.includes('city_country_mismatch')) return 'city';
  return 'error';
}

export async function saveProfile(userId: string, gender: Gender, patch: ProfilePatch): Promise<SaveResult> {
  if (!supabase) return 'error';
  if (Object.keys(patch).length === 0) return 'ok';
  const { error } = await supabase.from('profiles').update(cleanForGender(patch, gender)).eq('id', userId);
  return toSaveResult(error);
}

/** Mahr-Vorstellung: privat, nur Frauen, eigene Tabelle. «share»: nach einem Match zeigen (Standard aus). */
export async function loadMahr(userId: string): Promise<{ note: string; share: boolean }> {
  if (!supabase) return { note: '', share: false };
  const { data } = await supabase.from('private_details').select('mahr_note, mahr_share').eq('user_id', userId).maybeSingle();
  return { note: (data?.mahr_note as string | null) ?? '', share: !!data?.mahr_share };
}

export async function saveMahr(userId: string, note: string, share: boolean): Promise<SaveResult> {
  if (!supabase) return 'error';
  const value = note.trim() === '' ? null : note.trim();
  const { error } = await supabase.from('private_details').update({ mahr_note: value, mahr_share: share }).eq('user_id', userId);
  return toSaveResult(error);
}

/** Mahr des Gegenübers im aktiven Match – nur wenn sie es freigegeben hat, sonst null. */
export async function loadMatchMahr(matchId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_match_mahr', { p_match: matchId });
  if (error || typeof data !== 'string' || data.trim() === '') return null;
  return data;
}
