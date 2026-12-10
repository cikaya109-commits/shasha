import { QUOTES, QUOTE_DAYS, quoteFor } from '@/lib/quotes';
import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';
import tr from '@/i18n/locales/tr.json';
import ar from '@/i18n/locales/ar.json';
import ur from '@/i18n/locales/ur.json';
import id from '@/i18n/locales/id.json';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('Wort zur Ehe', () => {
  it('bleibt 3 Tage gleich und wechselt dann', () => {
    // Anfang eines 3-Tage-Blocks suchen
    let start = day(2026, 12, 1);
    while (quoteFor(start).id === quoteFor(new Date(start.getTime() - 86_400_000)).id) {
      start = new Date(start.getTime() + 86_400_000);
    }
    const first = quoteFor(start).id;
    for (let i = 0; i < QUOTE_DAYS; i++) expect(quoteFor(new Date(start.getTime() + i * 86_400_000)).id).toBe(first);
    expect(quoteFor(new Date(start.getTime() + QUOTE_DAYS * 86_400_000)).id).not.toBe(first);
  });
  it('gleiches Datum = gleiches Zitat, auch morgens und abends', () => {
    expect(quoteFor(new Date(2026, 11, 10, 0, 5)).id).toBe(quoteFor(new Date(2026, 11, 10, 23, 55)).id);
  });
  it('nach 30 Tagen beginnt die Reihe von vorn, alle 10 kommen vor', () => {
    const seen = new Set<string>();
    for (let i = 0; i < QUOTES.length * QUOTE_DAYS; i++) seen.add(quoteFor(new Date(2027, 0, 1 + i, 12)).id);
    expect(seen.size).toBe(QUOTES.length);
    expect(quoteFor(day(2027, 1, 1)).id).toBe(quoteFor(new Date(2027, 0, 1 + QUOTES.length * QUOTE_DAYS, 12)).id);
  });
  it('jedes Zitat und jede Quelle gibt es in allen 7 Sprachen', () => {
    for (const lang of [de, en, fr, tr, ar, ur, id]) {
      const q = lang.quotes as { title: string; collections: Record<string, string>; items: Record<string, string> };
      expect(q.title).toBeTruthy();
      expect(lang.header.filterShort).toBeTruthy();
      for (const quote of QUOTES) {
        expect(q.items[quote.id]?.length).toBeGreaterThan(10);
        if (quote.kind === 'hadith') expect(q.collections[quote.ref]).toBeTruthy();
      }
    }
  });
});
