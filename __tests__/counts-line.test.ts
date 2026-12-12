import i18next from 'i18next';
import de from '@/i18n/locales/de.json';
import ar from '@/i18n/locales/ar.json';
import { countsLine, countsLineKeys } from '@/lib/countsLine';

describe('Zählzeile in Entdecken', () => {
  it('nimmt die Einzahl nur bei genau 1', () => {
    expect(countsLineKeys(1, 1)).toEqual(['discover.countsActiveOne', 'discover.countsInFilterOne']);
    expect(countsLineKeys(0, 2)).toEqual(['discover.countsActive', 'discover.countsInFilter']);
  });

  it('schreibt «1 Mann aktiv · 1 passt» und «3 Frauen aktiv · 2 passen»', async () => {
    const i = i18next.createInstance();
    await i.init({ lng: 'de', resources: { de: { translation: de }, ar: { translation: ar } } });
    expect(countsLine(i.t, 'male', 1, 1)).toBe('1 Mann aktiv · 1 passt zu deinem Filter');
    expect(countsLine(i.t, 'female', 3, 2)).toBe('3 Frauen aktiv · 2 passen zu deinem Filter');
    await i.changeLanguage('ar');
    expect(countsLine(i.t, 'male', 1, 1)).toBe('رجل واحد نشط · واحد يناسب فلترك');
  });
});
