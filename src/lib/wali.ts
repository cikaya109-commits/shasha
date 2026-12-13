// Wali-Modus: eine Frau lädt bis zu 2 Vertrauenspersonen ein. Der Wali meldet sich mit eigener
// Nummer an (ohne Heiratsprofil) und kann die Chats NUR LESEN, ab dem Moment, in dem er dazukommt.
import { supabase } from '@/lib/supabase';
import { WEB_URL } from '@/lib/tazkiya';

export const RELATIONS = ['father', 'brother', 'uncle', 'son', 'other'] as const;
export type Relation = (typeof RELATIONS)[number];
export const MAX_GUARDIANS = 2;

export type GuardianStatus = 'pending' | 'active' | 'expired';
export type Guardian = { id: string; relation: Relation; status: GuardianStatus; created_at: string; expires_at: string; accepted_at: string | null; phone_end: string | null };
export type InviteState = 'open' | 'used' | 'expired' | 'invalid';
export type InviteInfo = { state: InviteState; firstName: string | null; relation: Relation | null };
export type WaliChat = { match_id: string; first_name: string | null; age: number | null; city: string | null; last_at: string | null; count: number };
export type WaliWoman = { id: string; first_name: string | null; relation: Relation; since: string; chats: WaliChat[] };
export type WaliMessage = {
  id: string;
  from_her: boolean;
  type: 'text' | 'voice' | 'call';
  body: string | null;
  hidden_kind: string | null;
  audio_path: string | null;
  duration_s: number | null;
  created_at: string;
  /** nur bei Anrufen: Art und Dauer, nie Inhalt */
  call_kind?: 'audio' | 'video' | null;
  call_seconds?: number | null;
};

export type WaliError = 'women_only' | 'too_many_guardians' | 'has_profile' | 'invalid_invite' | 'invite_used' | 'invite_expired' | 'already_guardian' | 'not_available' | 'network' | 'unknown';

const KNOWN: WaliError[] = ['women_only', 'too_many_guardians', 'has_profile', 'invalid_invite', 'invite_used', 'invite_expired', 'already_guardian', 'not_available'];

export function mapWaliError(message: string | undefined): WaliError {
  const m = String(message ?? '');
  const hit = KNOWN.find((k) => m.includes(k));
  if (hit) return hit;
  if (/network|fetch/i.test(m)) return 'network';
  return 'unknown';
}

/** Einladungs-Link: der Schlüssel steht hinter «#» und wird so nie an einen Server geschickt. */
export const waliLink = (token: string) => `${WEB_URL}/wali#${token}`;

/** Schlüssel aus «#…» oder ?t=… lesen (nur erlaubte Zeichen). */
export function waliTokenFrom(hash: string | null | undefined, param: string | null | undefined): string | null {
  const raw = (hash ?? '').replace(/^#/, '') || (param ?? '');
  return /^[A-Za-z0-9_-]{20,100}$/.test(raw) ? raw : null;
}

/** Plätze belegt (aktiv + offene Einladung). Abgelaufene zählen nicht. */
export function slotsUsed(list: Guardian[]): number {
  return list.filter((g) => g.status === 'active' || g.status === 'pending').length;
}

function isRelation(v: unknown): v is Relation {
  return typeof v === 'string' && (RELATIONS as readonly string[]).includes(v);
}

export function parseInviteInfo(data: unknown): InviteInfo {
  const d = data as { state?: unknown; first_name?: unknown; relation?: unknown } | null;
  const state = (['open', 'used', 'expired', 'invalid'] as const).find((s) => s === d?.state) ?? 'invalid';
  return { state, firstName: typeof d?.first_name === 'string' ? d.first_name : null, relation: isRelation(d?.relation) ? d.relation : null };
}

type Res<T> = { ok: true; data: T } | { ok: false; error: WaliError };

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<Res<T>> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: mapWaliError(error.message) };
  return { ok: true, data: data as T };
}

// Frau
export const myGuardians = () => call<Guardian[]>('my_guardians');
export async function inviteGuardian(relation: Relation): Promise<Res<{ id: string; token: string; expires_at: string }>> {
  const res = await call<{ id: string; token: string; expires_at: string }[]>('guardian_invite', { p_relation: relation });
  if (!res.ok) return res;
  const row = res.data?.[0];
  return row ? { ok: true, data: row } : { ok: false, error: 'unknown' };
}
export const removeGuardian = (id: string) => call<boolean>('remove_guardian', { p_id: id });

// Wali
export async function inviteInfo(token: string): Promise<InviteInfo> {
  const res = await call<unknown>('guardian_invite_info', { p_token: token });
  return res.ok ? parseInviteInfo(res.data) : { state: 'invalid', firstName: null, relation: null };
}
export const acceptInvite = (token: string) => call<{ id: string }>('accept_guardian_invite', { p_token: token });
export const waliOverview = () => call<WaliWoman[]>('guardian_overview');
export const waliMessages = (guardianId: string, matchId: string) => call<WaliMessage[]>('guardian_messages', { p_guardian: guardianId, p_match: matchId });
export const leaveAsWali = (id: string) => call<boolean>('guardian_leave', { p_id: id });

// Chat
export async function chatWaliActive(matchId: string): Promise<boolean> {
  const res = await call<boolean>('chat_wali_active', { p_match: matchId });
  return res.ok && res.data === true;
}
