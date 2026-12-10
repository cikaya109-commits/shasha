import { chunks, folderPaths, isAccountId, pickKey, sameSecret } from '../supabase/functions/account-purge/logic';

describe('Konto endgültig löschen (Serverfunktion)', () => {
  it('nimmt nur echte Konto-IDs (nie leer oder mit Schrägstrich)', () => {
    expect(isAccountId('943cce21-ccf8-465d-b064-137a0599e28e')).toBe(true);
    expect(isAccountId('')).toBe(false);
    expect(isAccountId('../')).toBe(false);
    expect(isAccountId('943cce21-ccf8-465d-b064-137a0599e28e/x')).toBe(false);
    expect(isAccountId(null)).toBe(false);
  });

  it('löscht nur Dateien direkt im eigenen Ordner', () => {
    expect(folderPaths('abc', ['1.jpg', '', null, 'x/2.jpg', '3.jpg'])).toEqual(['abc/1.jpg', 'abc/3.jpg']);
  });

  it('teilt lange Listen in Stücke', () => {
    expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunks([], 3)).toEqual([]);
  });

  it('vergleicht Passwörter genau', () => {
    expect(sameSecret('abc', 'abc')).toBe(true);
    expect(sameSecret('abc', 'abd')).toBe(false);
    expect(sameSecret('abc', 'abcd')).toBe(false);
  });

  it('nimmt den neuen Schlüssel, sonst den alten', () => {
    expect(pickKey('{"default":"neu"}', 'alt')).toBe('neu');
    expect(pickKey(undefined, 'alt')).toBe('alt');
    expect(pickKey('kaputt', 'alt')).toBe('alt');
  });
});

import { confirmWordMatches, finalDeletionDate, showStoreHint } from '@/lib/account';
import { mapError } from '@/lib/registration';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('Konto löschen (App-Regeln)', () => {
  it('Bestätigungswort: genau das Wort, Gross/klein egal', () => {
    expect(confirmWordMatches('löschen ', 'LÖSCHEN')).toBe(true);
    expect(confirmWordMatches('LÖSCHE', 'LÖSCHEN')).toBe(false);
    expect(confirmWordMatches('', '')).toBe(false);
    expect(confirmWordMatches('sil', 'SİL')).toBe(true);
    expect(confirmWordMatches('loschen', 'LÖSCHEN')).toBe(true);
    expect(confirmWordMatches('SİL', 'SİL')).toBe(true);
    expect(confirmWordMatches('حذف', 'حذف')).toBe(true);
  });

  it('endgültig 30 Tage nach dem Antrag', () => {
    expect(finalDeletionDate('2026-12-10T10:00:00Z').toISOString()).toBe('2027-01-09T10:00:00.000Z');
  });

  it('Abo-Hinweis nur bei Gold, das sich im Store verlängert', () => {
    expect(showStoreHint({ is_gold: true, will_renew: true, store: 'app_store' })).toBe(true);
    expect(showStoreHint({ is_gold: true, will_renew: false, store: 'app_store' })).toBe(false);
    expect(showStoreHint({ is_gold: true, will_renew: true, store: 'test' })).toBe(false);
    expect(showStoreHint({ is_gold: false, will_renew: true, store: 'app_store' })).toBe(false);
    expect(showStoreHint(null)).toBe(false);
  });

  it('gesperrte Nummer wird verständlich gemeldet', () => {
    expect(mapError({ message: 'phone_blocked' })).toBe('phoneBlocked');
  });
});
