/**
 * Tazkiya (Empfehlungen): Webseite für Bürgende und (Etappe 5b.3) die Einladungen in der App.
 * Die Webseite spricht nur mit der Serverfunktion «tazkiya»; sie braucht keine Anmeldung.
 */
import { supabaseAnonKey, supabaseUrl } from './supabase';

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
  | 'rate_limited' | 'sms_failed' | 'network' | 'unknown';

const KNOWN: readonly string[] = [
  'invalid_invite', 'invite_expired', 'family_not_allowed', 'invalid_phone', 'own_phone', 'invalid_relation',
  'invalid_years', 'invalid_name', 'invalid_text', 'contact_not_allowed', 'text_not_allowed', 'already_endorsed',
  'phone_limit', 'verification_invalid', 'code_expired', 'too_many_attempts', 'wrong_code', 'code_pending',
  'rate_limited', 'sms_failed',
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
