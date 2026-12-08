/**
 * Matches: gegenseitiges Interesse. Läuft nur über die Serverfunktion get_matches();
 * scharfe Fotos liefert die Funktion photo-links nur bei einem bestehenden Match.
 */
import type { Card } from './discover';
import { mapServerError, type ServerError } from './discover';
import { supabase } from './supabase';

export type Match = Omit<Card, 'rank' | 'my_action'> & {
  match_id: string;
  status: 'active' | 'waiting' | 'ended';
  matched_at: string;
  /** Letzte Nachricht (null, solange noch niemand geschrieben hat) */
  last_message_at: string | null;
  last_message_type: 'text' | 'voice' | null;
  /** null bei Sprachnachricht oder ausgeblendeter Nachricht */
  last_message_body: string | null;
  last_message_hidden: boolean | null;
  last_from_me: boolean | null;
  unread_count: number;
};

/** So lange gilt ein Match in der Liste als «Neu». */
export const NEW_MATCH_MS = 48 * 60 * 60 * 1000;

export function isFreshMatch(matchedAt: string, now: number = Date.now()): boolean {
  const t = Date.parse(matchedAt);
  return Number.isFinite(t) && now - t < NEW_MATCH_MS && now >= t;
}

/** Zeitpunkt der letzten Bewegung: letzte Nachricht, sonst der Match selbst. */
export const lastActivity = (m: Pick<Match, 'matched_at' | 'last_message_at'>) => Date.parse(m.last_message_at ?? m.matched_at);

/** Neueste Bewegung zuerst (der Server sortiert schon so; hier zur Sicherheit). */
export function sortMatches(list: Match[]): Match[] {
  return [...list].sort((a, b) => lastActivity(b) - lastActivity(a));
}

export function findMatch(list: Match[], matchId: string): Match | null {
  return list.find((m) => m.match_id === matchId) ?? null;
}

export async function loadMatches(): Promise<{ ok: true; matches: Match[] } | { ok: false; error: ServerError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('get_matches');
  if (error) return { ok: false, error: mapServerError(error.message) };
  return { ok: true, matches: sortMatches((data ?? []) as Match[]) };
}

/** Blockieren: beendet den Match; beide sehen sich danach nirgends mehr. */
export async function blockUser(id: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('block_user', { p_id: id });
  return !error;
}
