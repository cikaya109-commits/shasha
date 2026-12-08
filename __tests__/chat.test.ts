import { dayKey, lastReadOwnId, mapChatError, mergeMessages, type Message } from '../src/lib/chat';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));
jest.mock('expo-audio', () => ({ AudioQuality: { MEDIUM: 64 }, IOSOutputFormat: { MPEG4AAC: 'aac ' } }));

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

import { formatDuration, randomId, toSeconds, voiceFormat, voicePath } from '../src/lib/voice';

describe('Sprachnachrichten in der App', () => {
  test('Dauer: zu kurz → null, sonst 1–60 Sekunden', () => {
    expect(toSeconds(300)).toBeNull();
    expect(toSeconds(900)).toBe(1);
    expect(toSeconds(12_400)).toBe(12);
    expect(toSeconds(75_000)).toBe(60);
    expect(toSeconds(NaN)).toBeNull();
  });

  test('Anzeige der Dauer', () => {
    expect(formatDuration(7)).toBe('0:07');
    expect(formatDuration(60)).toBe('1:00');
  });

  test('Pfad passt zur Server-Regel <match>/<ich>/<uuid>.<endung>', () => {
    const p = voicePath('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'm4a');
    expect(p).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.m4a$/);
    expect(randomId()).not.toBe(randomId());
  });

  test('Format: Web nimmt WebM auf, Handy M4A', () => {
    expect(voiceFormat('web')).toEqual({ ext: 'webm', mime: 'audio/webm' });
    expect(voiceFormat('ios')).toEqual({ ext: 'm4a', mime: 'audio/mp4' });
  });
});
