/**
 * Konto löschen (Etappe 7.1) und Nummern-Sperre.
 * Löschen: sofort unsichtbar, 30 Tage zum Umentscheiden, danach löscht der Server alles endgültig.
 * Alle Regeln prüft der Server; die App ruft nur die Funktionen auf.
 */
import { supabase } from './supabase';

export const DELETION_GRACE_DAYS = 30;

/** Bestätigungswort vergleichen: Gross/klein, Leerzeichen am Rand und Akzente/Umlaute egal
 *  (z. B. «loschen» auf einer Tastatur ohne Ö, oder «sil» statt «SİL»). */
export function confirmWordMatches(input: string, word: string): boolean {
  const norm = (s: string) =>
    s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').toUpperCase();
  return word.trim().length > 0 && norm(input) === norm(word);
}

/** Tag der endgültigen Löschung. */
export function finalDeletionDate(requestedAt: string | Date, days = DELETION_GRACE_DAYS): Date {
  const d = new Date(requestedAt);
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

/** Datum lesbar in der App-Sprache, z. B. «9. Januar 2027». */
export function formatDay(date: Date, lang: string): string {
  try {
    return date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Darf/soll der Hinweis zum Apple-Abo erscheinen? (Gold, das sich verlängert) */
export function showStoreHint(plan: { is_gold: boolean; will_renew: boolean; store: string | null } | null): boolean {
  return !!plan && plan.is_gold && plan.will_renew && (plan.store === 'app_store' || plan.store === 'play_store');
}

export async function requestDeletion(): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('request_account_deletion');
  return !error;
}

export async function cancelDeletion(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('cancel_account_deletion');
  return !error && data === true;
}

export async function acknowledgeLastChance(): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('acknowledge_last_chance');
  return !error;
}

export async function myPhoneBlocked(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('my_phone_blocked');
  return !error && data === true;
}
