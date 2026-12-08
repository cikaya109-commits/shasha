/**
 * Sicherheits-Tipps im Chat: einmal zeigen, bis «Verstanden» getippt wurde (gilt für alle Chats).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'shayra.safetyTipsSeen';

export async function safetyTipsSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return false;
  }
}

export async function markSafetyTipsSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    /* nicht schlimm: dann erscheinen die Tipps nochmals */
  }
}

/** Hinweis unter einer Nachricht nur für Nachrichten der anderen Person mit Markierung. */
export function flagNotice(msg: { sender_id: string; flag?: 'money' | 'insult' | null; hidden_kind: string | null }, me: string): 'money' | 'insult' | null {
  if (msg.sender_id === me || msg.hidden_kind) return null;
  return msg.flag ?? null;
}
