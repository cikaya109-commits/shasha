import { LANGUAGES, isRTL, pickInitialLanguage } from '@/i18n/languages';
import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';
import tr from '@/i18n/locales/tr.json';
import ar from '@/i18n/locales/ar.json';
import ur from '@/i18n/locales/ur.json';
import id from '@/i18n/locales/id.json';

const locales: Record<string, unknown> = { de, en, fr, tr, ar, ur, id };

function keysOf(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k));
}

describe('Sprachen', () => {
  it('hat genau die 7 Sprachen aus SPEC.md', () => {
    expect([...LANGUAGES].sort()).toEqual(['ar', 'de', 'en', 'fr', 'id', 'tr', 'ur']);
    expect(Object.keys(locales).sort()).toEqual([...LANGUAGES].sort());
  });

  it.each(LANGUAGES.filter((l) => l !== 'de'))('%s hat dieselben Texte wie Deutsch', (lang) => {
    expect(keysOf(locales[lang]).sort()).toEqual(keysOf(de).sort());
  });

  it.each([...LANGUAGES])('%s hat keine leeren Texte', (lang) => {
    const flat = keysOf(locales[lang]).map((path) =>
      path.split('.').reduce<any>((o, k) => o?.[k], locales[lang]),
    );
    flat.forEach((value) => expect(String(value).trim()).not.toBe(''));
  });

  it('Arabisch und Urdu laufen von rechts nach links, alle anderen nicht', () => {
    expect(isRTL('ar')).toBe(true);
    expect(isRTL('ur')).toBe(true);
    (['de', 'en', 'fr', 'tr', 'id'] as const).forEach((l) => expect(isRTL(l)).toBe(false));
  });

  it('nimmt die Handysprache, sonst Englisch', () => {
    expect(pickInitialLanguage(['de-CH'])).toBe('de');
    expect(pickInitialLanguage(['ar_AE'])).toBe('ar');
    expect(pickInitialLanguage(['es', 'TR'])).toBe('tr');
    expect(pickInitialLanguage(['ja', null, undefined])).toBe('en');
    expect(pickInitialLanguage([])).toBe('en');
  });
});
