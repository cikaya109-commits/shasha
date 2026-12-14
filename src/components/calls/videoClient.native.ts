/**
 * Eine einzige Stream-Verbindung für die ganze App – auch wenn das iPhone die App
 * nur im Hintergrund startet, weil ein Anruf klingelt (App geschlossen, Sperrbildschirm).
 * Der Schlüssel kommt immer vom Server (call-token, nur mit aktivem Match).
 */
import { StreamVideoClient, StreamVideoRN } from '@stream-io/video-react-native-sdk';

import { answerCall, type CallError, endCall, fetchCallToken } from '@/lib/calls';
import { supabase } from '@/lib/supabase';

let current: StreamVideoClient | null = null;
let pending: Promise<StreamVideoClient | undefined> | null = null;

export function getVideoClient(): StreamVideoClient | null {
  return current;
}

async function firstName(uid: string): Promise<string> {
  if (!supabase) return '';
  const { data } = await supabase.from('profiles').select('first_name').eq('id', uid).maybeSingle();
  return (data as { first_name?: string } | null)?.first_name ?? '';
}

/** Verbindet (einmal) und gibt die Verbindung zurück; ohne Anmeldung oder Match: undefined */
export function connectVideoClient(name?: string): Promise<StreamVideoClient | undefined> {
  if (current) return Promise.resolve(current);
  if (pending) return pending;
  pending = (async () => {
    try {
      const tk = await fetchCallToken('connect');
      if (!tk) return undefined;
      if (current) return current;
      const made = StreamVideoClient.getOrCreateInstance({
        apiKey: tk.apiKey,
        user: { id: tk.userId, name: name ?? (await firstName(tk.userId)) },
        token: tk.token,
        tokenProvider: async () => {
          const next = await fetchCallToken('connect');
          if (!next) throw new Error('call_token_failed');
          return next.token;
        },
        options: { logLevel: 'warn' },
      });
      current = made;
      return made;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

export async function disconnectVideoClient(): Promise<void> {
  const c = current;
  current = null;
  if (c) await c.disconnectUser().catch(() => undefined);
}

/** Abmelden: dieses iPhone bekommt keine Anrufe mehr für die bisherige Person */
export async function forgetCallDevice(): Promise<void> {
  try {
    await StreamVideoRN.onPushLogout();
  } catch {
    // ohne Verbindung: Stream entfernt alte Geräte selbst
  }
  await disconnectVideoClient();
}

// Angenommene Anrufe: unsere Datenbank (Minuten, Wali-Eintrag) erfährt es genau einmal
const answered = new Map<string, number>();

export async function answerOnce(callId: string): Promise<{ ok: true; maxSeconds: number } | { ok: false; error: CallError }> {
  const known = answered.get(callId);
  if (known !== undefined) return { ok: true, maxSeconds: known };
  const res = await answerCall(callId);
  if (res.ok) answered.set(callId, res.maxSeconds);
  return res;
}

export function answeredMaxSeconds(callId: string): number | null {
  return answered.get(callId) ?? null;
}

/** Vor dem Beitreten zu einem eingehenden Anruf (auch vom Sperrbildschirm): erst unsere Datenbank */
export async function beforeIncomingJoin(callId: string): Promise<void> {
  const res = await answerOnce(callId);
  if (!res.ok) {
    await endCall(callId).catch(() => undefined);
    throw new Error(res.error);
  }
}
