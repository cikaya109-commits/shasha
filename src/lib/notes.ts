/**
 * Interesse mit Nachricht: kurzer Satz beim Interesse zeigen (nur ohne Match).
 * Guthaben schreibt nur der Server gut (nach bestätigtem Kauf über RevenueCat); Gold hat 1 pro Woche inklusive.
 */
import type { Admirer } from './discover';
import { supabase } from './supabase';

export const NOTE_MAX = 150;
export const NOTE_PRODUCTS = { 1: 'ch.unickat.shayra.note.1', 3: 'ch.unickat.shayra.note.3' } as const;
export type NoteAmount = keyof typeof NOTE_PRODUCTS;

export type NoteStatus = { enabled: boolean; credits: number; gold_free: boolean; next_free_at: string | null };
export type NoteError =
  | 'note_off'
  | 'note_length'
  | 'note_contact'
  | 'note_not_allowed'
  | 'note_already'
  | 'note_not_needed'
  | 'not_available'
  | 'no_credits'
  | 'too_many_attempts'
  | 'focus_full'
  | 'generic';

/** Leerzeichen zusammenfassen wie der Server */
export const cleanNote = (text: string) => text.replace(/\s+/g, ' ').trim();
export const noteLengthOk = (text: string) => {
  const n = cleanNote(text).length;
  return n >= 2 && n <= NOTE_MAX;
};

export function amountOfProduct(productId: string): NoteAmount | null {
  if (productId === NOTE_PRODUCTS[1]) return 1;
  if (productId === NOTE_PRODUCTS[3]) return 3;
  return null;
}

export function noteErrorOf(message: string | null | undefined): NoteError {
  const m = message ?? '';
  for (const e of [
    'note_off',
    'note_length',
    'note_contact',
    'note_not_allowed',
    'note_already',
    'note_not_needed',
    'not_available',
    'no_credits',
    'too_many_attempts',
    'focus_full',
  ] as const) {
    if (m.includes(e)) return e;
  }
  return 'generic';
}

/** Darf ich jetzt eine Nachricht schicken (Gold frei oder Guthaben)? */
export const canSendNote = (s: NoteStatus | null) => !!s && s.enabled && (s.gold_free || s.credits > 0);

export async function loadNoteStatus(): Promise<NoteStatus | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_note_status');
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as NoteStatus | undefined;
  return row ?? null;
}

export async function sendInterestWithNote(
  to: string,
  note: string,
): Promise<{ ok: true; matched: boolean } | { ok: false; error: NoteError }> {
  if (!noteLengthOk(note)) return { ok: false, error: 'note_length' };
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('express_interest_with_note', { p_to: to, p_note: cleanNote(note) });
  if (error) return { ok: false, error: noteErrorOf(error.message) };
  const res = (data ?? {}) as { ok?: boolean; matched?: boolean; error?: string };
  if (res.ok) return { ok: true, matched: !!res.matched };
  return { ok: false, error: noteErrorOf(res.error) };
}

/** Interesse mit Nachricht, das ich bekommen habe (auch ohne Gold sichtbar) */
export async function loadInterestNotes(): Promise<(Admirer & { note: string })[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_interest_notes');
  if (error) return null;
  return (data ?? []) as (Admirer & { note: string })[];
}

/** Wie viele Nachrichten mit Interesse habe ich noch nicht angeschaut? (Karte auf der Matches-Seite) */
export async function loadUnseenNoteCount(): Promise<number> {
  if (!supabase) return 0;
  const { data, error } = await supabase.rpc('get_unseen_note_count');
  return error ? 0 : Number(data ?? 0);
}

/** Seite «Wer hat Interesse gezeigt» geöffnet → Nachrichten gelten als gesehen (Zahlen verschwinden). */
export async function markNotesSeen(): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('mark_notes_seen');
}
