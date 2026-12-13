import { supabase } from '@/lib/supabase';

/**
 * Tipp-Anzeige im Chat. Nur ein kurzes Signal «tippt gerade» über einen privaten
 * Echtzeit-Kanal; der Server lässt nur die zwei Personen des aktiven Matches zu.
 * Kein Text, nichts wird gespeichert.
 */

/** So oft wird «tippt» höchstens gesendet. */
export const TYPING_SEND_MS = 2000;
/** So lange bleibt die Anzeige ohne neues Signal stehen. */
export const TYPING_SHOW_MS = 4500;

/** Soll jetzt ein neues «tippt» gesendet werden? (höchstens alle 2 Sekunden, nur wenn Text da ist) */
export function shouldSendTyping(text: string, lastSentAt: number | null, now: number): boolean {
  if (!text.trim()) return false;
  return lastSentAt === null || now - lastSentAt >= TYPING_SEND_MS;
}

/** Signal vom Gegenüber prüfen: nur bekannte Form, nur von der anderen Person. */
export function readTypingSignal(payload: unknown, partnerId: string | null): boolean | null {
  if (!partnerId || typeof payload !== 'object' || payload === null) return null;
  const p = payload as { uid?: unknown; on?: unknown };
  if (p.uid !== partnerId || typeof p.on !== 'boolean') return null;
  return p.on;
}

export type TypingChannel = { send: (on: boolean) => void; close: () => void };

export function openTypingChannel(matchId: string, myId: string, onSignal: (payload: unknown) => void): TypingChannel {
  if (!supabase) return { send: () => undefined, close: () => undefined };
  const client = supabase;
  let joined = false;
  const channel = client
    .channel(`typing:${matchId}`, { config: { private: true, broadcast: { self: false } } })
    .on('broadcast', { event: 'typing' }, ({ payload }) => onSignal(payload))
    .subscribe((status) => {
      joined = status === 'SUBSCRIBED';
    });
  return {
    send: (on) => {
      if (!joined) return;
      channel.send({ type: 'broadcast', event: 'typing', payload: { uid: myId, on } }).catch(() => undefined);
    },
    close: () => {
      client.removeChannel(channel);
    },
  };
}
