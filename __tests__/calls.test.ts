import { callRemaining, callSound, clock, mapCallError, minutesLeft, waitingKey } from '@/lib/calls';
import de from '@/i18n/locales/de.json';
import ar from '@/i18n/locales/ar.json';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('Anrufe: Hilfsfunktionen', () => {
  test('Fehler vom Server werden erkannt', () => {
    expect(mapCallError('no_minutes_other')).toBe('no_minutes_other');
    expect(mapCallError('ERROR: busy')).toBe('busy');
    expect(mapCallError(undefined)).toBe('unknown');
    expect(mapCallError('etwas anderes')).toBe('unknown');
  });

  test('Uhr und Minuten', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(65)).toBe('1:05');
    expect(clock(-3)).toBe('0:00');
    expect(minutesLeft(1799)).toBe(29);
    expect(minutesLeft(-10)).toBe(0);
  });

  test('Restzeit zählt erst, wenn beide verbunden sind', () => {
    expect(callRemaining(600, null, 1_000_000)).toBe(600);
    expect(callRemaining(600, 1_000_000, 1_000_000 + 61_000)).toBe(539);
    expect(callRemaining(60, 0, 10 * 60_000)).toBe(0);
  });

  test('jeder Fehler hat einen Text', () => {
    for (const lang of [de, ar]) {
      for (const code of ['busy', 'no_minutes_me', 'no_minutes_other', 'calls_off_me', 'calls_off_other', 'calls_disabled', 'video_disabled', 'too_many_calls', 'not_available', 'unknown']) {
        expect((lang.call.error as Record<string, string>)[code]).toBeTruthy();
      }
    }
  });
});

import { callLogText } from '@/lib/calls';

describe('Anruf-Einträge', () => {
  test('Dauer in ganzen Minuten, mindestens 1', () => {
    expect(callLogText('video', 720)).toEqual({ key: 'call.logVideo', min: 12 });
    expect(callLogText('audio', 20)).toEqual({ key: 'call.logAudio', min: 1 });
    expect(callLogText('audio', 61)).toEqual({ key: 'call.logAudio', min: 2 });
  });
  test('nicht angenommen', () => {
    expect(callLogText('video', null).key).toBe('call.logMissedVideo');
    expect(callLogText('audio', 0).key).toBe('call.logMissedAudio');
  });
});

describe('Anruf-Töne und Wartetext', () => {
  it('Angerufene: Klingelton nur beim Klingeln', () => {
    expect(callSound('ringing', true)).toBe('ring');
    expect(callSound('connecting', true)).toBeNull();
    expect(callSound('live', true)).toBeNull();
    expect(callSound('ended', true)).toBeNull();
  });
  it('Anrufer: Freiton nur bis zur Verbindung', () => {
    expect(callSound('connecting', false)).toBe('ringback');
    expect(callSound('live', false)).toBeNull();
    expect(callSound('ended', false)).toBeNull();
  });
  it('wer angenommen hat, sieht «Verbinde», wer anruft «Klingelt bei …»', () => {
    expect(waitingKey(true)).toBe('call.connecting');
    expect(waitingKey(false)).toBe('call.calling');
  });
  it('Töne gibt es als Dateien', () => {
    const fs = require('node:fs');
    expect(fs.statSync('assets/sounds/ring.wav').size).toBeGreaterThan(1000);
    expect(fs.statSync('assets/sounds/ringback.wav').size).toBeGreaterThan(1000);
  });
});
