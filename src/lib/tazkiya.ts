/**
 * Tazkiya (Empfehlungen): Webseite für Bürgende und (Etappe 5b.3) die Einladungen in der App.
 * Die Webseite spricht nur mit der Serverfunktion «tazkiya»; sie braucht keine Anmeldung.
 */
import { useEffect, useState } from 'react';

import { supabase, supabaseAnonKey, supabaseUrl } from './supabase';

export const RELATIONS = ['imam_teacher', 'employer', 'family_friend', 'study', 'neighborhood'] as const;
export type Relation = (typeof RELATIONS)[number];
export const TEXT_MIN = 20;
export const TEXT_MAX = 400;
export const YEARS_MIN = 1;
export const YEARS_MAX = 60;

export type InviteState = 'open' | 'used' | 'expired' | 'invalid';

export type EndorserError =
  | 'invalid_invite' | 'invite_expired' | 'family_not_allowed' | 'invalid_phone' | 'own_phone' | 'invalid_relation'
  | 'invalid_years' | 'invalid_name' | 'invalid_text' | 'contact_not_allowed' | 'text_not_allowed' | 'already_endorsed'
  | 'phone_limit' | 'verification_invalid' | 'code_expired' | 'too_many_attempts' | 'wrong_code' | 'code_pending'
  | 'rate_limited' | 'sms_failed' | 'country_not_supported' | 'sms_paused' | 'network' | 'unknown';

const KNOWN: readonly string[] = [
  'invalid_invite', 'invite_expired', 'family_not_allowed', 'invalid_phone', 'own_phone', 'invalid_relation',
  'invalid_years', 'invalid_name', 'invalid_text', 'contact_not_allowed', 'text_not_allowed', 'already_endorsed',
  'phone_limit', 'verification_invalid', 'code_expired', 'too_many_attempts', 'wrong_code', 'code_pending',
  'rate_limited', 'sms_failed', 'country_not_supported', 'sms_paused',
];

export function mapEndorserError(code: unknown): EndorserError {
  return typeof code === 'string' && KNOWN.includes(code) ? (code as EndorserError) : 'unknown';
}

/** Bei diesen Fehlern muss die Person ihre Angaben (Name, Text …) ändern, nicht die Nummer */
export const isDetailsError = (e: EndorserError) =>
  ['invalid_name', 'invalid_text', 'contact_not_allowed', 'text_not_allowed', 'invalid_relation', 'invalid_years'].includes(e);

/** Link aus der Adresse lesen: …/tazkiya#TOKEN (der Teil nach # geht nie an einen Server) oder ?t=TOKEN */
export function tokenFrom(hash: string | null | undefined, param: string | null | undefined): string | null {
  const raw = (hash ?? '').replace(/^#/, '') || (param ?? '');
  return /^[A-Za-z0-9_-]{40,60}$/.test(raw) ? raw : null;
}

/** Text gültig? (gleiche Grenzen wie der Server) */
export const textOk = (text: string) => {
  const n = text.trim().length;
  return n >= TEXT_MIN && n <= TEXT_MAX;
};
export const nameOk = (name: string, max: number) => {
  const n = name.trim();
  return n.length >= 1 && n.length <= max && !/[0-9@/]/.test(n);
};

export type EndorsementDraft = {
  token: string;
  phone: string;
  firstName: string;
  lastName: string;
  relation: Relation;
  years: number;
  text: string;
  notFamily: boolean;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: EndorserError };

async function call<T>(body: Record<string, unknown>): Promise<Result<T>> {
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/tazkiya`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: supabaseAnonKey },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: mapEndorserError(data?.error) };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export const inviteInfo = (token: string) =>
  call<{ state: InviteState; firstName: string | null; lang: string | null }>({ action: 'info', token });

export const sendEndorserCode = (d: EndorsementDraft, lang: string) =>
  call<{ verification: string }>({ action: 'send', lang, ...d });

export const confirmEndorsement = (d: EndorsementDraft, verification: string, code: string) =>
  call<{ ok: true }>({ action: 'confirm', verification, code, ...d });

// ---------------------------------------------------------------
// App: eigene Einladungen und Empfehlungen (Etappe 5b.3)
// ---------------------------------------------------------------
/** Adresse der Webseite für Bürgende (später eigene Domain über EXPO_PUBLIC_WEB_URL) */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || 'https://shasha.expo.app').replace(/\/$/, '');
export const DEFAULT_MAX_SLOTS = 3;
export const INVITE_NAME_MAX = 40;

/** Persönlicher Link; der Teil nach # geht nie an einen Server */
export const inviteLink = (token: string) => `${WEB_URL}/tazkiya#${token}`;

export type Invite = { id: string; name: string; status: 'sent' | 'used' | 'revoked'; expires_at: string; sent_at: string };
export type MyEndorsement = {
  id: string;
  endorser_name: string;
  relation: Relation;
  years_known: number;
  text: string;
  is_visible: boolean;
  flagged: boolean;
  created_at: string;
};

export type InviteView = 'waiting' | 'expired';

/** Was die App zu einer Einladung zeigt (eingelöste und zurückgezogene erscheinen nicht) */
export function inviteView(i: Invite, now = Date.now()): InviteView | null {
  if (i.status !== 'sent') return null;
  return new Date(i.expires_at).getTime() > now ? 'waiting' : 'expired';
}

/** Belegte Plätze: offene, nicht abgelaufene Einladungen + erhaltene Empfehlungen (wie der Server) */
export function slotsUsed(invites: Invite[], endorsements: MyEndorsement[], now = Date.now()): number {
  return invites.filter((i) => inviteView(i, now) === 'waiting').length + endorsements.length;
}

export type InviteError = 'too_many_invites' | 'rate_limited' | 'text_not_allowed' | 'invalid_name' | 'not_available' | 'network' | 'unknown';

export function mapInviteError(message: string | undefined): InviteError {
  const m = message ?? '';
  for (const code of ['too_many_invites', 'rate_limited', 'text_not_allowed', 'invalid_name', 'not_available'] as const) {
    if (m.includes(code)) return code;
  }
  if (/network|fetch/i.test(m)) return 'network';
  return 'unknown';
}

export async function loadTazkiya(userId: string): Promise<{ invites: Invite[]; endorsements: MyEndorsement[]; max: number } | null> {
  if (!supabase) return null;
  const [inv, end, cfg] = await Promise.all([
    supabase.from('endorsement_invites').select('id, name, status, expires_at, sent_at').eq('user_id', userId).in('status', ['sent']).order('created_at'),
    supabase
      .from('endorsements')
      .select('id, endorser_name, relation, years_known, text, is_visible, flagged, created_at')
      .eq('user_id', userId)
      .order('created_at'),
    supabase.from('app_config').select('value').eq('key', 'tazkiya_max_invites').maybeSingle(),
  ]);
  if (inv.error || end.error) return null;
  const max = Number(cfg.data?.value);
  return {
    invites: (inv.data ?? []) as Invite[],
    endorsements: (end.data ?? []) as MyEndorsement[],
    max: Number.isInteger(max) && max > 0 ? max : DEFAULT_MAX_SLOTS,
  };
}

type InviteResult = { ok: true; link: string } | { ok: false; error: InviteError };

async function linkFrom(rpc: Promise<{ data: unknown; error: { message?: string } | null }>): Promise<InviteResult> {
  const { data, error } = await rpc;
  if (error) return { ok: false, error: mapInviteError(error.message) };
  const token = (Array.isArray(data) ? data[0] : data)?.token as string | undefined;
  return token ? { ok: true, link: inviteLink(token) } : { ok: false, error: 'unknown' };
}

export function createInvite(name: string): Promise<InviteResult> {
  if (!supabase) return Promise.resolve({ ok: false, error: 'unknown' });
  return linkFrom(supabase.rpc('create_endorsement_invite', { p_name: name.trim() }) as never);
}

/** Erinnern: neuer Link (der alte gilt nicht mehr), wieder 14 Tage */
export function renewInvite(id: string): Promise<InviteResult> {
  if (!supabase) return Promise.resolve({ ok: false, error: 'unknown' });
  return linkFrom(supabase.rpc('renew_endorsement_invite', { p_id: id }) as never);
}

export async function revokeInvite(id: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('revoke_endorsement_invite', { p_id: id });
  return !error;
}

export async function setEndorsementVisible(id: string, visible: boolean): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('set_endorsement_visible', { p_id: id, p_visible: visible });
  return !error;
}

// ---------------------------------------------------------------
// Etappe 5b.4: Empfehlungen anderer Personen (Entdecken, Match-Profil)
// ---------------------------------------------------------------
/** Was die App über eine fremde Empfehlung erfährt. Der Text kommt nur bei einem Match (sonst null). */
export type ShownEndorsement = {
  id: string;
  endorser_name: string;
  relation: Relation;
  years_known: number;
  text: string | null;
  created_at: string;
};

/** Nur gültige Zeilen behalten (Schutz vor unerwarteten Daten) */
export function cleanEndorsements(rows: unknown): ShownEndorsement[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (r): r is ShownEndorsement =>
      !!r && typeof r.id === 'string' && typeof r.endorser_name === 'string' &&
      (RELATIONS as readonly string[]).includes(r.relation) && Number.isInteger(r.years_known) &&
      (r.text === null || typeof r.text === 'string'),
  );
}

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; list: ShownEndorsement[] }>();

/** Empfehlungen einer Person laden. Der Server entscheidet, was sichtbar ist (Vorschlag heute / Match). */
export async function loadEndorsements(userId: string): Promise<ShownEndorsement[] | null> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.list;
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_endorsements', { p_user: userId });
  if (error) return null;
  const list = cleanEndorsements(data);
  cache.set(userId, { at: Date.now(), list });
  return list;
}

/** Empfehlungen für eine Karte (null = lädt noch oder Fehler → nichts zeigen) */
export function useEndorsements(userId: string | undefined): ShownEndorsement[] | null {
  const [state, setState] = useState<{ id?: string; list: ShownEndorsement[] | null }>({ list: null });
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    loadEndorsements(userId).then((list) => alive && setState({ id: userId, list }));
    return () => {
      alive = false;
    };
  }, [userId]);
  return state.id === userId ? state.list : null;
}
