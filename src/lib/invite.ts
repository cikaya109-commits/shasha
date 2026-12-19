/**
 * Freunde einladen: jede Person hat einen eigenen Code (XXXX-XXXX).
 * Eine neue Person gibt ihn in den ersten 7 Tagen ein. Belohnt wird nur, wer einlädt (7 Tage Gold),
 * sobald die neue Person ein fertiges Profil und ein freigegebenes Foto hat. Alles prüft der Server.
 */
import { supabase } from './supabase';
import { WEB_URL } from './tazkiya';

export type MyInvite = {
  code: string;
  rewarded_this_year: number;
  max_per_year: number;
  reward_days: number;
  can_enter_code: boolean;
  was_invited: boolean;
};
export type InviteError =
  | 'invite_off'
  | 'invite_invalid'
  | 'invite_own'
  | 'invite_already'
  | 'invite_too_late'
  | 'invite_not_new'
  | 'too_many_attempts'
  | 'generic';

/** Eingabe säubern: findet «ABCD-EFGH» auch in einer eingefügten Nachricht → «ABCD-EFGH» oder null */
export function normalizeInviteCode(input: string | null | undefined): string | null {
  const text = (input ?? '').toUpperCase();
  const inText = text.match(/(?:^|[^A-Z0-9-])([A-Z2-9]{4})-([A-Z2-9]{4})(?![A-Z0-9-])/);
  if (inText) return `${inText[1]}-${inText[2]}`;
  const raw = text.replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z2-9]{8}$/.test(raw)) return null;
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/** Link für Freunde (Code nach «#»: landet nicht in Server-Protokollen) */
export const inviteLink = (code: string) => `${WEB_URL}/invite#${code}`;

/** Code aus «#…» (Webseite) oder ?code=… (App-Link) lesen */
export function inviteCodeFrom(hash: string | null | undefined, param: string | null | undefined): string | null {
  return normalizeInviteCode((hash ?? '').replace(/^#/, '')) ?? normalizeInviteCode(param);
}

export function inviteErrorOf(message: string | null | undefined): InviteError {
  const m = message ?? '';
  for (const e of [
    'invite_off',
    'invite_invalid',
    'invite_own',
    'invite_already',
    'invite_too_late',
    'invite_not_new',
    'too_many_attempts',
  ] as const) {
    if (m.includes(e)) return e;
  }
  return 'generic';
}

export async function loadMyInvite(): Promise<MyInvite | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_my_invite');
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as MyInvite | undefined;
  return row ?? null;
}

export async function submitInviteCode(code: string): Promise<{ ok: true } | { ok: false; error: InviteError }> {
  const clean = normalizeInviteCode(code);
  if (!clean) return { ok: false, error: 'invite_invalid' };
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('use_invite_code', { p_code: clean });
  if (error) return { ok: false, error: inviteErrorOf(error.message) };
  const res = (data ?? {}) as { ok?: boolean; error?: string };
  if (res.ok) return { ok: true };
  return { ok: false, error: inviteErrorOf(res.error) };
}

/** Aktivtag merken (einmal pro Tag zählt; Fehler egal) */
export async function noteAppOpen(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('note_app_open');
  } catch {
    /* nicht wichtig */
  }
}

/** Soll der Hinweis «Freunde einladen» jetzt kommen? (Server zählt das Zeigen gleich mit) */
export async function takeInviteNudge(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('take_invite_nudge');
  return !error && data === true;
}

export async function inviteNudgeDone(): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('invite_nudge_done');
}
