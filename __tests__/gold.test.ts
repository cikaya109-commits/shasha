import { compareRows, monthsOf, savingsPercent, sortPackages, trialDays } from '../src/lib/gold';
import de from '../src/i18n/locales/de.json';
import ar from '../src/i18n/locales/ar.json';
import en from '../src/i18n/locales/en.json';
import fr from '../src/i18n/locales/fr.json';
import id from '../src/i18n/locales/id.json';
import tr from '../src/i18n/locales/tr.json';
import ur from '../src/i18n/locales/ur.json';

jest.mock('../src/lib/supabase', () => ({ supabase: null, supabaseUrl: '', supabaseAnonKey: '' }));

describe('Gold-Hilfen', () => {
  test('Pakete immer 1 / 3 / 12 Monate, fremde fallen weg', () => {
    const list = [{ packageType: 'ANNUAL' }, { packageType: 'LIFETIME' }, { packageType: 'MONTHLY' }, { packageType: 'THREE_MONTH' }];
    expect(sortPackages(list).map((p) => p.packageType)).toEqual(['MONTHLY', 'THREE_MONTH', 'ANNUAL']);
    expect(sortPackages([{ packageType: 'WEEKLY' }])).toEqual([]);
    expect(monthsOf('ANNUAL')).toBe(12);
    expect(monthsOf('WEEKLY')).toBe(1);
  });

  test('Ersparnis nur ab 5 % und nur bei längerer Laufzeit', () => {
    expect(savingsPercent(10, 60, 12)).toBe(50);
    expect(savingsPercent(10, 27, 3)).toBe(10);
    expect(savingsPercent(10, 29, 3)).toBeNull();
    expect(savingsPercent(10, 10, 1)).toBeNull();
    expect(savingsPercent(null, 60, 12)).toBeNull();
    expect(savingsPercent(10, 0, 12)).toBeNull();
  });

  test('Testphase nur, wenn sie gratis ist', () => {
    expect(trialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 })).toBe(7);
    expect(trialDays({ price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 })).toBe(7);
    expect(trialDays({ price: 1.99, periodUnit: 'DAY', periodNumberOfUnits: 7 })).toBeNull();
    expect(trialDays(null)).toBeNull();
  });

  test('Vergleich: Ghost gratis nur, wenn der Server es sagt', () => {
    const rows = compareRows({ free: 5, gold: 25 }, false);
    expect(rows.find((r) => r.key === 'daily')).toMatchObject({ free: '5', gold: '25' });
    expect(rows.find((r) => r.key === 'ghost')).toMatchObject({ free: false, gold: true });
    expect(compareRows({ free: 5, gold: 25 }, true).find((r) => r.key === 'ghost')?.free).toBe(true);
  });

  test('Gold-Texte in allen 7 Sprachen vollständig', () => {
    const keys = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    const want = keys(de.gold).sort();
    for (const l of [en, fr, tr, ar, ur, id]) {
      expect(keys(l.gold).sort()).toEqual(want);
      for (const k of want) {
        const v = k.split('.').reduce((o: any, x) => o[x], l.gold);
        expect(String(v).trim()).not.toBe('');
      }
    }
    for (const sec of ['ghost', 'admirers', 'verify'] as const) {
      const g = keys(de[sec]).sort();
      for (const l of [en, fr, tr, ar, ur, id]) expect(keys(l[sec]).sort()).toEqual(g);
    }
    const dk = Object.keys(de.discover).sort();
    for (const l of [en, fr, tr, ar, ur, id]) expect(Object.keys(l.discover).sort()).toEqual(dk);
    for (const r of compareRows({ free: 5, gold: 25 }, false)) expect(want).toContain(`rows.${r.key}`);
  });
});
