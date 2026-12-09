/**
 * Ausweis + Selfie (Etappe 5.5). Starten geht nur über die Serverfunktion «veriff»;
 * das Ergebnis setzt nur der Server. Die App liest nur den eigenen Stand.
 */
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { supabase, supabaseAnonKey, supabaseUrl } from './supabase';

export type VerifyStatus = 'started' | 'submitted' | 'approved' | 'declined' | 'resubmission' | 'expired' | 'abandoned' | 'review' | 'mismatch';
export type MyVerification = {
  verified: boolean;
  status: VerifyStatus | null;
  reason: 'birthdate' | 'gender' | 'no_birthdate' | 'photo' | 'duplicate' | null;
  attempts_left: number;
  last_at: string | null;
};
export type StartError = 'already_verified' | 'too_many_attempts' | 'profile_incomplete' | 'rate_limited' | 'verify_paused' | 'not_configured' | 'error';

/** Was die Seite zeigen soll */
export type View = 'verified' | 'checking' | 'mismatch' | 'retry' | 'blocked' | 'start';

export function viewOf(v: MyVerification | null): View {
  if (!v) return 'start';
  if (v.verified) return 'verified';
  if (v.status === 'submitted' || v.status === 'review') return 'checking';
  // Ausweis passt nicht zum Profil oder Foto passt nicht → Support
  if (v.status === 'mismatch' || v.reason === 'photo') return 'mismatch';
  if (v.attempts_left <= 0) return 'blocked';
  if (v.status === 'declined' || v.status === 'resubmission') return 'retry';
  return 'start';
}

export async function loadVerification(): Promise<MyVerification | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_my_verification');
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as MyVerification | undefined;
  return row ?? null;
}

export async function startVerification(): Promise<{ ok: true; url: string } | { ok: false; error: StartError }> {
  if (!supabase) return { ok: false, error: 'error' };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: 'error' };
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/veriff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: supabaseAnonKey },
      body: JSON.stringify({ action: 'start' }),
    });
    const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (res.ok && body?.url?.startsWith('https://')) return { ok: true, url: body.url };
    const known: StartError[] = ['already_verified', 'too_many_attempts', 'profile_incomplete', 'rate_limited', 'verify_paused', 'not_configured'];
    const e = known.find((k) => k === body?.error);
    return { ok: false, error: e ?? 'error' };
  } catch {
    return { ok: false, error: 'error' };
  }
}

/** Veriff im App-Browser öffnen; kommt zurück, wenn die Person fertig ist oder schliesst. */
/** Adresse, mit der sich das Veriff-Fenster in der App schliesst (die Wegweiser-Seite /verify-done leitet dorthin). */
export const APP_RETURN_URL = 'shayra://verify-done';

export async function openVerification(url: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.open(url, '_blank', 'noopener');
    return;
  }
  await WebBrowser.openAuthSessionAsync(url, APP_RETURN_URL).catch(() => undefined);
}
