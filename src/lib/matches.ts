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
  /** Fokus-Regel (5b.5) */
  last_message_farewell: boolean | null;
  ended_at: string | null;
  end_reason: 'friendly' | 'silence' | null;
  ended_by_me: boolean | null;
  /** Nur aktive Gespräche: wann es ohne neue Nachricht endet / ab wann der Hinweis kommt */
  ends_at: string | null;
  warn_at: string | null;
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

// ---------------------------------------------------------------
// Fokus-Regel (Etappe 5b.5)
// ---------------------------------------------------------------
export const DEFAULT_FOCUS_MAX = 3;
/** So lange bleibt ein beendetes Gespräch lesbar (wie auf dem Server). */
export const ENDED_VISIBLE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Zahl aus app_config (ohne neue App-Version änderbar) */
export async function loadFocusMax(): Promise<number> {
  if (!supabase) return DEFAULT_FOCUS_MAX;
  const { data } = await supabase.from('app_config').select('value').eq('key', 'max_active_conversations').maybeSingle();
  const n = Number(data?.value);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_FOCUS_MAX;
}

/** Fokus-Regel: Wie viele Gespräche sind belegt? (vor dem Interesse prüfen) */
export type FocusStatus = { active: number; max: number; full: boolean };
export async function loadFocusStatus(): Promise<FocusStatus | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_focus_status');
  if (error || !data) return null;
  const d = data as Partial<FocusStatus>;
  return { active: Number(d.active ?? 0), max: Number(d.max ?? DEFAULT_FOCUS_MAX), full: !!d.full };
}

export const activeCount = (list: Pick<Match, 'status'>[]) => list.filter((m) => m.status === 'active').length;

/** Ganze Tage bis zum Ende wegen Stille, wenn der Hinweis fällig ist; sonst null. */
export function silenceDaysLeft(m: Pick<Match, 'status' | 'ends_at' | 'warn_at'>, now: number = Date.now()): number | null {
  if (m.status !== 'active' || !m.ends_at || !m.warn_at) return null;
  const warn = Date.parse(m.warn_at);
  const end = Date.parse(m.ends_at);
  if (!Number.isFinite(warn) || !Number.isFinite(end) || now < warn) return null;
  return Math.max(1, Math.ceil((end - now) / DAY_MS));
}

/** Bis wann ein beendetes Gespräch noch lesbar ist */
export function readableUntil(m: Pick<Match, 'ended_at'>): Date | null {
  const t = m.ended_at ? Date.parse(m.ended_at) : NaN;
  return Number.isFinite(t) ? new Date(t + ENDED_VISIBLE_DAYS * DAY_MS) : null;
}

/** Welcher Hinweis bei einem beendeten Gespräch */
export function endedKind(m: Pick<Match, 'status' | 'end_reason' | 'ended_by_me'>): 'byMe' | 'byOther' | 'silence' | null {
  if (m.status !== 'ended') return null;
  if (m.end_reason === 'silence') return 'silence';
  return m.ended_by_me ? 'byMe' : 'byOther';
}

/** Freundlich beenden: der Server schickt die Abschiedsnachricht und gibt den Platz frei. */
export async function endConversation(matchId: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('end_conversation', { p_match: matchId });
  return !error;
}

/** Gespräch wieder aufnehmen (nur nach freundlichem Beenden, 3 Tage, einmal, andere Person stimmt zu) */
export type ResumeStatus = { can_request: boolean; pending_mine: boolean; pending_for_me: boolean; declined: boolean; until: string | null };
export type ResumeError = 'not_available' | 'resume_expired' | 'resume_used' | 'focus_full' | 'other_full' | 'generic';

export function resumeErrorOf(v: unknown): ResumeError {
  const m = typeof v === 'string' ? v : '';
  for (const e of ['not_available', 'resume_expired', 'resume_used', 'focus_full', 'other_full'] as const) if (m.includes(e)) return e;
  return 'generic';
}

export async function loadResumeStatus(matchId: string): Promise<ResumeStatus | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_resume_status', { p_match: matchId });
  return error || !data ? null : (data as ResumeStatus);
}

export async function requestResume(matchId: string): Promise<{ ok: true } | { ok: false; error: ResumeError }> {
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('request_resume', { p_match: matchId });
  if (error) return { ok: false, error: resumeErrorOf(error.message) };
  const d = (data ?? {}) as { ok?: boolean; error?: string };
  return d.ok ? { ok: true } : { ok: false, error: resumeErrorOf(d.error) };
}

export async function answerResume(matchId: string, accept: boolean): Promise<{ ok: true; accepted: boolean } | { ok: false; error: ResumeError }> {
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('answer_resume', { p_match: matchId, p_accept: accept });
  if (error) return { ok: false, error: resumeErrorOf(error.message) };
  const d = (data ?? {}) as { ok?: boolean; accepted?: boolean; error?: string };
  return d.ok ? { ok: true, accepted: !!d.accepted } : { ok: false, error: resumeErrorOf(d.error) };
}
