import { supabase } from './supabase';

/**
 * Anrufe (Audio/Video) – Teil ohne Stream-SDK, läuft überall (auch Web und Tests).
 * Wer wen anrufen darf, wie lange und ob mit Video, entscheidet der Server.
 * Ton und Bild werden nicht aufgezeichnet.
 */

export type CallKind = 'audio' | 'video';

export type CallError =
  | 'busy'
  | 'no_minutes_me'
  | 'no_minutes_other'
  | 'calls_off_me'
  | 'calls_off_other'
  | 'calls_disabled'
  | 'video_disabled'
  | 'too_many_calls'
  | 'not_available'
  | 'unknown';

const CODES: CallError[] = [
  'busy',
  'no_minutes_me',
  'no_minutes_other',
  'calls_off_me',
  'calls_off_other',
  'calls_disabled',
  'video_disabled',
  'too_many_calls',
  'not_available',
];

export function mapCallError(message: string | undefined): CallError {
  const m = message ?? '';
  return CODES.find((c) => m.includes(c)) ?? 'unknown';
}

/** Tageslimit mit Gold (der Server entscheidet; nur für den Gold-Hinweis) */
export const GOLD_CALL_SECONDS = 60 * 60;

/** Ab wann vor Ende gewarnt wird */
export const CALL_WARN_SECONDS = 120;
/** So lange klingelt es höchstens (wie auf dem Server/bei Stream) */
export const RING_SECONDS = 30;

/** Restzeit als ganze Minuten (abgerundet, nie negativ) */
export function minutesLeft(seconds: number): number {
  return Math.max(0, Math.floor(seconds / 60));
}

/** Countdown «mm:ss» */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Restzeit des laufenden Anrufs (Sekunden), ab dem Moment, in dem beide verbunden sind */
export function callRemaining(maxSeconds: number, connectedAt: number | null, now: number): number {
  if (connectedAt === null) return maxSeconds;
  return Math.max(0, maxSeconds - Math.floor((now - connectedAt) / 1000));
}

/** Welcher Ton gerade läuft: Klingeln beim Angerufenen, Freiton beim Anrufer, sonst Stille */
export type CallSound = 'ring' | 'ringback' | null;
export function callSound(phase: 'ringing' | 'connecting' | 'live' | 'ended', incoming: boolean): CallSound {
  if (incoming) return phase === 'ringing' ? 'ring' : null;
  return phase === 'connecting' ? 'ringback' : null;
}

/** Text, solange noch keine Verbindung steht: wer angenommen hat, sieht «Verbinde …» */
export function waitingKey(incoming: boolean): 'call.connecting' | 'call.calling' {
  return incoming ? 'call.connecting' : 'call.calling';
}

export type CallMinutes = { remaining: number; limit: number; callsEnabled: boolean; videoEnabled: boolean };

export async function getCallMinutes(): Promise<CallMinutes | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_call_minutes');
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return null;
  return { remaining: row.remaining_seconds, limit: row.limit_seconds, callsEnabled: row.calls_enabled, videoEnabled: row.video_enabled };
}

export async function startCall(matchId: string, kind: CallKind): Promise<{ ok: true; callId: string; maxSeconds: number } | { ok: false; error: CallError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('start_call', { p_match: matchId, p_kind: kind });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return { ok: false, error: mapCallError(error?.message) };
  return { ok: true, callId: row.call_id, maxSeconds: row.max_seconds };
}

export async function answerCall(callId: string): Promise<{ ok: true; maxSeconds: number } | { ok: false; error: CallError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('answer_call', { p_call: callId });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return { ok: false, error: mapCallError(error?.message) };
  return { ok: true, maxSeconds: row.max_seconds };
}

export async function endCall(callId: string): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('end_call', { p_call: callId });
}

export type CallToken = { apiKey: string; userId: string; token: string; maxSeconds?: number; kind?: CallKind };

/** Schlüssel für Stream vom Server: «connect» (Anrufe empfangen) oder für einen bestimmten Anruf */
export async function fetchCallToken(mode: 'connect' | 'call', callId?: string): Promise<CallToken | null> {
  if (!supabase) return null;
  const body = mode === 'call' ? { mode, call_id: callId } : { mode };
  const { data, error } = await supabase.functions.invoke('call-token', { method: 'POST', body });
  if (error || !data?.token || !data?.api_key) return null;
  return { apiKey: data.api_key, userId: data.user_id, token: data.token, maxSeconds: data.max_seconds, kind: data.kind };
}

/** Anrufe erlauben (Profil-Schalter) */
export async function setCallsAllowed(userId: string, value: boolean): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('profiles').update({ calls_allowed: value }).eq('id', userId);
  return !error;
}

/** Anruf-Eintrag im Chat (kein Inhalt, nur Art und Dauer) */
export type CallLogEntry = { kind: CallKind; status: 'ended' | 'missed' | 'declined'; by_me: boolean; created_at: string; seconds: number | null };

export async function loadCallLog(matchId: string): Promise<CallLogEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('call_log', { p_match: matchId });
  if (error || !Array.isArray(data)) return [];
  return data as CallLogEntry[];
}

/** Text-Schlüssel und Minuten für einen Anruf-Eintrag («Videoanruf · 12 Min.» / «… nicht angenommen») */
export function callLogText(kind: CallKind, seconds: number | null): { key: string; min: number } {
  const video = kind === 'video';
  if (!seconds) return { key: video ? 'call.logMissedVideo' : 'call.logMissedAudio', min: 0 };
  return { key: video ? 'call.logVideo' : 'call.logAudio', min: Math.max(1, Math.ceil(seconds / 60)) };
}
