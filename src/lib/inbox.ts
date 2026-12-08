/**
 * Hinweise in der App: Zahl am Tab «Matches» und Einblendung «Neue Nachricht von …».
 * Die Zahl kommt vom Server (get_inbox_count); Echtzeit nur für eigene Matches (RLS).
 */
import type { Message } from './chat';
import { supabase } from './supabase';

/** Welcher Chat ist gerade offen? Für diesen Chat gibt es keine Einblendung. */
let activeChat: string | null = null;
export const setActiveChat = (id: string | null) => {
  activeChat = id;
};
export const getActiveChat = () => activeChat;

/** Kleine Benachrichtigung «es hat sich etwas geändert» (z. B. Chat gelesen). */
const listeners = new Set<() => void>();
export function onInboxChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
export function notifyInboxChange(): void {
  listeners.forEach((cb) => cb());
}

/** Einblendung nur für Nachrichten der anderen Person und nicht für den offenen Chat. */
export function shouldShowBanner(msg: Pick<Message, 'sender_id' | 'match_id'>, me: string | null, openChat: string | null): boolean {
  return !!me && msg.sender_id !== me && msg.match_id !== openChat;
}

export type BannerPreview = { kind: 'hidden' | 'voice' | 'text'; text: string };

export const BANNER_TEXT_MAX = 80;

/** Vorschau-Text für die Einblendung (gekürzt, eine Zeile). */
export function bannerPreview(msg: Pick<Message, 'type' | 'body' | 'hidden_kind'>): BannerPreview {
  if (msg.hidden_kind || (msg.type === 'text' && msg.body == null)) return { kind: 'hidden', text: '' };
  if (msg.type === 'voice') return { kind: 'voice', text: '' };
  const one = (msg.body ?? '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(one);
  return { kind: 'text', text: chars.length > BANNER_TEXT_MAX ? chars.slice(0, BANNER_TEXT_MAX - 1).join('') + '…' : one };
}

/** Zahl für den Tab: nichts bei 0, höchstens «99+». */
export function badgeLabel(count: number): string | undefined {
  if (!Number.isFinite(count) || count <= 0) return undefined;
  return count > 99 ? '99+' : String(Math.floor(count));
}

export async function loadInboxCount(): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_inbox_count');
  return error ? null : Number(data ?? 0);
}

/**
 * Echtzeit für alle eigenen Chats und Matches. Die Leseregeln (RLS) sorgen dafür,
 * dass nur Nachrichten aus eigenen, aktiven Matches ankommen.
 */
export function subscribeInbox(onMessage: (m: Message) => void, onMatchChange: () => void): () => void {
  if (!supabase) return () => undefined;
  const client = supabase;
  const channel = client
    .channel('inbox')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => onMessage(payload.new as Message))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => onMatchChange())
    .subscribe();
  return () => {
    client.removeChannel(channel);
  };
}
