import { callRemaining, clock, mapCallError, minutesLeft } from '@/lib/calls';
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
