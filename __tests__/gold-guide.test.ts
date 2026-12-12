import { formatMoney, GUIDE_PRICES, guidePlans, savingsPercent } from '@/lib/gold';
import { compactPhotoHeight } from '@/lib/layout';

jest.mock('@/lib/supabase', () => ({ supabase: null, supabaseAnonKey: null, supabaseUrl: null }));

describe('Gold: Richtpreise, solange der App Store noch keine Preise liefert', () => {
  it('Schweiz: CHF 19.90 / 44.90 / 119 wie in der Preisliste', () => {
    expect(guidePlans('CH').map((g) => [g.duration, g.months, g.price, g.currency])).toEqual([
      ['MONTHLY', 1, 19.9, 'CHF'],
      ['THREE_MONTH', 3, 44.9, 'CHF'],
      ['ANNUAL', 12, 119, 'CHF'],
    ]);
  });
  it('unbekannter Markt → «Andere» (USD)', () => {
    expect(guidePlans(null)[0]).toMatchObject({ price: 14.99, currency: 'USD' });
    expect(guidePlans('XX')[2]).toMatchObject({ price: 89.99, currency: 'USD' });
  });
  it('jeder Markt: längere Laufzeit ist pro Monat günstiger', () => {
    for (const m of Object.keys(GUIDE_PRICES)) {
      const [one, three, year] = guidePlans(m);
      expect(savingsPercent(one.price, three.price, 3)).toBeGreaterThan(0);
      expect(savingsPercent(one.price, year.price, 12)!).toBeGreaterThan(savingsPercent(one.price, three.price, 3)!);
    }
  });
  it('Preis wird mit Währung geschrieben', () => {
    expect(formatMoney(19.9, 'CHF', 'de-CH')).toMatch(/CHF/);
    expect(formatMoney(119, 'CHF', 'de-CH')).toMatch(/119/);
  });
});

describe('Profilseite: Foto etwa ein Drittel des Bildschirms', () => {
  it('Drittel, aber mindestens 220 und höchstens 340 Punkte', () => {
    expect(compactPhotoHeight(844)).toBe(281);
    expect(compactPhotoHeight(500)).toBe(220);
    expect(compactPhotoHeight(1400)).toBe(340);
  });
});
