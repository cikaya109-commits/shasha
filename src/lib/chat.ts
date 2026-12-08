/**
 * Chat: Nachrichten lesen (direkt, nur eigene Matches dank RLS), senden (nur über send_message),
 * Echtzeit für neue Nachrichten, Lesestand.
 */
import { notifyInboxChange } from './inbox';
import { supabase } from './supabase';

export type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  type: 'text' | 'voice';
  body: string | null;
  hidden_kind: 'phone' | 'email' | 'link' | null;
  /** Vom Server markiert: Geldforderung oder Beleidigung (Nachricht bleibt sichtbar) */
  flag?: 'money' | 'insult' | null;
  audio_path: string | null;
  duration_s: number | null;
  /** Abschiedsnachricht (Fokus-Regel): ohne Text, die App zeigt den Standardtext in der eigenen Sprache */
  farewell?: boolean;
  created_at: string;
};

export type ChatError = 'not_available' | 'empty_message' | 'message_too_long' | 'too_many_messages' | 'daily_limit' | 'network' | 'unknown';

export const MESSAGE_MAX = 500;
export const PAGE_SIZE = 40;
const COLUMNS = 'id, match_id, sender_id, type, body, hidden_kind, flag, audio_path, duration_s, farewell, created_at';

export function mapChatError(message: string | undefined): ChatError {
  const m = message ?? '';
  for (const code of ['not_available', 'empty_message', 'message_too_long', 'too_many_messages', 'daily_limit'] as const) {
    if (m.includes(code)) return code;
  }
  if (/network|fetch/i.test(m)) return 'network';
  return 'unknown';
}

/** Nachrichten zusammenführen: ohne Doppelte, älteste zuerst. */
export function mergeMessages(old: Message[], incoming: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const m of [...old, ...incoming]) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
}

/** Die eigene Nachricht, unter der «Gelesen» steht: die letzte eigene, die das Gegenüber gelesen hat. */
export function lastReadOwnId(list: Message[], me: string, partnerReadAt: string | null): string | null {
  if (!partnerReadAt) return null;
  const read = Date.parse(partnerReadAt);
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m.sender_id === me && Date.parse(m.created_at) <= read) {
      // Nur anzeigen, wenn danach keine eigene ungelesene mehr kommt, sonst wäre es verwirrend
      return list.slice(i + 1).some((x) => x.sender_id === me) ? null : m.id;
    }
  }
  return null;
}

/** Tag einer Nachricht als JJJJ-MM-TT in der Zeitzone des Handys (für Trennlinien). */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function loadMessages(matchId: string, before?: string): Promise<{ ok: true; messages: Message[] } | { ok: false; error: ChatError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  let q = supabase.from('messages').select(COLUMNS).eq('match_id', matchId).order('created_at', { ascending: false }).limit(PAGE_SIZE);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q;
  if (error) return { ok: false, error: mapChatError(error.message) };
  return { ok: true, messages: ((data ?? []) as Message[]).reverse() };
}

export async function sendMessage(matchId: string, body: string): Promise<{ ok: true; message: Message } | { ok: false; error: ChatError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { data, error } = await supabase.rpc('send_message', { p_match: matchId, p_body: body });
  if (error) return { ok: false, error: mapChatError(error.message) };
  const row = (Array.isArray(data) ? data[0] : data) as Message | undefined;
  return row ? { ok: true, message: row } : { ok: false, error: 'unknown' };
}

export async function markChatRead(matchId: string): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('mark_chat_read', { p_match: matchId });
  notifyInboxChange();
}

export async function getPartnerRead(matchId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_partner_read', { p_match: matchId });
  return error ? null : ((data as string | null) ?? null);
}

/** Neue Nachrichten in Echtzeit. Gibt eine Funktion zum Abmelden zurück. */
export function subscribeMessages(matchId: string, onMessage: (m: Message) => void): () => void {
  if (!supabase) return () => undefined;
  const client = supabase;
  const channel = client
    .channel(`chat:${matchId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) =>
      onMessage(payload.new as Message),
    )
    .subscribe();
  return () => {
    client.removeChannel(channel);
  };
}

/** Lese-Anzeige ein- oder ausschalten (gilt in beide Richtungen). */
export async function setReadReceipts(userId: string, value: boolean): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('profiles').update({ read_receipts: value }).eq('id', userId);
  return !error;
}
