import { dayKey, lastReadOwnId, mapChatError, mergeMessages, type Message } from '../src/lib/chat';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

const msg = (id: string, sender: string, at: string): Message => ({
  id, match_id: 'm', sender_id: sender, type: 'text', body: id, hidden_kind: null, audio_path: null, duration_s: null, created_at: at,
});

describe('Chat-Regeln in der App', () => {
  test('Nachrichten ohne Doppelte, älteste zuerst (Echtzeit + eigene Antwort)', () => {
    const a = msg('a', 'me', '2026-12-08T10:00:00Z');
    const b = msg('b', 'du', '2026-12-08T10:01:00Z');
    const c = msg('c', 'me', '2026-12-08T10:02:00Z');
    expect(mergeMessages([c, a], [b, c]).map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  test('«Gelesen» unter der letzten eigenen gelesenen Nachricht', () => {
    const list = [msg('a', 'me', '2026-12-08T10:00:00Z'), msg('b', 'du', '2026-12-08T10:01:00Z'), msg('c', 'me', '2026-12-08T10:02:00Z')];
    expect(lastReadOwnId(list, 'me', '2026-12-08T10:05:00Z')).toBe('c');
  });

  test('kein «Gelesen», wenn danach noch eine ungelesene eigene kommt', () => {
    const list = [msg('a', 'me', '2026-12-08T10:00:00Z'), msg('c', 'me', '2026-12-08T10:02:00Z')];
    expect(lastReadOwnId(list, 'me', '2026-12-08T10:01:00Z')).toBeNull();
  });

  test('kein «Gelesen», wenn ausgeschaltet oder nie gelesen', () => {
    expect(lastReadOwnId([msg('a', 'me', '2026-12-08T10:00:00Z')], 'me', null)).toBeNull();
    expect(lastReadOwnId([msg('a', 'du', '2026-12-08T10:00:00Z')], 'me', '2026-12-08T11:00:00Z')).toBeNull();
  });

  test('Tag für Trennlinien', () => {
    expect(dayKey(new Date(2026, 11, 8, 23, 30).toISOString())).toBe('2026-12-08');
  });

  test('Serverfehler werden verständlich zugeordnet', () => {
    expect(mapChatError('message_too_long')).toBe('message_too_long');
    expect(mapChatError('too_many_messages')).toBe('too_many_messages');
    expect(mapChatError('not_available')).toBe('not_available');
    expect(mapChatError('TypeError: Network request failed')).toBe('network');
    expect(mapChatError('irgendwas')).toBe('unknown');
  });
});
