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

import { formatDuration, toSeconds, voiceFormat } from '../src/lib/voice';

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

  test('Format: Web nimmt WebM auf, Handy M4A', () => {
    expect(voiceFormat('web')).toEqual({ ext: 'webm', mime: 'audio/webm' });
    expect(voiceFormat('ios')).toEqual({ ext: 'm4a', mime: 'audio/mp4' });
  });
});

import {
  MAX_LINK_PATHS,
  mapDbError,
  parseLinkPaths,
  parseSendParams,
  sniffAudio,
  statusFor,
} from '../supabase/functions/voice/logic';

describe('Serverfunktion «voice»', () => {
  const head = (bytes: number[]) => {
    const b = new Uint8Array(64);
    b.set(bytes);
    return b;
  };
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

  test('erkennt echte Audiodateien am Dateianfang', () => {
    expect(sniffAudio(head([0, 0, 0, 0x20, ...ascii('ftypM4A ')]))).toEqual({ ext: 'm4a', mime: 'audio/mp4' });
    expect(sniffAudio(head([0, 0, 0, 0x18, ...ascii('ftypmp42')]))?.ext).toBe('m4a');
    expect(sniffAudio(head([0x1a, 0x45, 0xdf, 0xa3]))?.ext).toBe('webm');
    expect(sniffAudio(head(ascii('OggS')))?.ext).toBe('ogg');
    expect(sniffAudio(head([0xff, 0xf1, 0x50, 0x80]))?.ext).toBe('aac');
  });

  test('lehnt alles andere ab', () => {
    expect(sniffAudio(head(ascii('<html>kein Audio</html>')))).toBeNull();
    expect(sniffAudio(head([0xff, 0xd8, 0xff, 0xe0]))).toBeNull(); // JPEG
    expect(sniffAudio(head(ascii('%PDF-1.7')))).toBeNull();
    expect(sniffAudio(head([0, 0, 0, 0x20, ...ascii('ftypheic')]))).toBeNull(); // Bild im MP4-Gewand
    expect(sniffAudio(new Uint8Array(5))).toBeNull();
  });

  test('Match und Dauer aus der Adresse', () => {
    const u = (q: string) => new URL(`https://x.test/voice?${q}`);
    const id = '11111111-1111-4111-8111-111111111111';
    expect(parseSendParams(u(`match=${id}&duration=12`))).toEqual({ ok: true, match: id, duration: 12 });
    expect(parseSendParams(u(`match=${id}&duration=0`))).toEqual({ ok: false, error: 'invalid_duration' });
    expect(parseSendParams(u(`match=${id}&duration=61`))).toEqual({ ok: false, error: 'invalid_duration' });
    expect(parseSendParams(u(`match=${id}&duration=5.5`))).toEqual({ ok: false, error: 'invalid_duration' });
    expect(parseSendParams(u(`match=abc&duration=5`))).toEqual({ ok: false, error: 'invalid_request' });
  });

  test('Liste für Links: nur gültige Pfade, höchstens 50', () => {
    const p = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.m4a';
    expect(parseLinkPaths({ paths: [p, p] })).toEqual({ ok: true, paths: [p] });
    expect(parseLinkPaths({ paths: ['../../photos-full/x.jpg'] }).ok).toBe(false);
    expect(parseLinkPaths({ paths: [] }).ok).toBe(false);
    expect(parseLinkPaths({ paths: Array(MAX_LINK_PATHS + 1).fill(p) }).ok).toBe(false);
    expect(parseLinkPaths(null).ok).toBe(false);
  });

  test('Fehler-Codes', () => {
    expect(mapDbError('ERROR: daily_limit')).toBe('daily_limit');
    expect(mapDbError('irgendwas')).toBe('db_failed');
    expect(statusFor('not_available')).toBe(403);
    expect(statusFor('daily_limit')).toBe(429);
    expect(statusFor('invalid_audio')).toBe(400);
  });
});
