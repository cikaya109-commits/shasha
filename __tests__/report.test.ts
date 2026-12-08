jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { canSendReport, isReportReason, mapReportError, REPORT_NOTE_MAX, REPORT_REASONS } from '@/lib/report';

import de from '../src/i18n/locales/de.json';

describe('Melden', () => {
  test('Gründe stimmen mit der Datenbank überein', () => {
    expect([...REPORT_REASONS]).toEqual(['fake', 'photos', 'harassment', 'money', 'contact', 'underage', 'other']);
    for (const r of REPORT_REASONS) expect((de.report.reasons as Record<string, string>)[r]).toBeTruthy();
  });

  test('Senden erst mit Grund und höchstens 500 Zeichen', () => {
    expect(canSendReport(null, '')).toBe(false);
    expect(canSendReport('fake', '')).toBe(true);
    expect(canSendReport('other', 'x'.repeat(REPORT_NOTE_MAX))).toBe(true);
    expect(canSendReport('other', 'x'.repeat(REPORT_NOTE_MAX + 1))).toBe(false);
  });

  test('nur bekannte Gründe', () => {
    expect(isReportReason('money')).toBe(true);
    expect(isReportReason('spam')).toBe(false);
    expect(isReportReason(3)).toBe(false);
  });

  test('Fehler vom Server', () => {
    expect(mapReportError('too_many_reports')).toBe('too_many_reports');
    expect(mapReportError('not_available')).toBe('not_available');
    expect(mapReportError('TypeError: Failed to fetch')).toBe('network');
    expect(mapReportError(undefined)).toBe('unknown');
    for (const e of ['not_available', 'note_too_long', 'too_many_reports', 'network', 'unknown']) {
      expect((de.report.errors as Record<string, string>)[e]).toBeTruthy();
    }
  });
});
