import i18n from 'i18next';

import { aboutMe, aboutOther, otherGender } from '@/i18n/gender';
import { LANGUAGES } from '@/i18n/languages';
import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';
import tr from '@/i18n/locales/tr.json';
import ar from '@/i18n/locales/ar.json';
import ur from '@/i18n/locales/ur.json';
import id from '@/i18n/locales/id.json';
import { parseGender } from '@/theme/genderStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const locales: Record<string, object> = { de, en, fr, tr, ar, ur, id };

function flatKeys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? flatKeys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('Wer wen sieht: Frauen sehen Männer, Männer sehen Frauen', () => {
  it('die andere Person hat immer das andere Geschlecht', () => {
    expect(otherGender('female')).toBe('male');
    expect(otherGender('male')).toBe('female');
  });
});

describe('Texte mit er/sie', () => {
  it.each([...LANGUAGES])('%s: jeder er/sie-Text gibt es in beiden Varianten', (lang) => {
    const keys = flatKeys(locales[lang]);
    const gendered = new Set(keys.filter((k) => /_(female|male)$/.test(k)).map((k) => k.replace(/_(female|male)$/, '')));
    expect(gendered.size).toBeGreaterThan(0);
    gendered.forEach((base) => {
      expect(keys).toContain(`${base}_female`);
      expect(keys).toContain(`${base}_male`);
    });
  });

  beforeAll(async () => {
    await i18n.init({ lng: 'de', resources: { de: { translation: de } } });
  });

  it('ein Mann liest über SIE, eine Frau über IHN', () => {
    expect(i18n.t('matches.empty', aboutOther('male'))).toContain('wenn sie es auch tut');
    expect(i18n.t('matches.empty', aboutOther('female'))).toContain('wenn er es auch tut');
  });

  it('Frauen: «Mein idealer Partner», Männer: «Meine ideale Partnerin»', () => {
    expect(i18n.t('profile.idealPartner', aboutMe('female'))).toBe('Mein idealer Partner');
    expect(i18n.t('profile.idealPartner', aboutMe('male'))).toBe('Meine ideale Partnerin');
  });
});

describe('Gespeichertes Geschlecht', () => {
  it('akzeptiert nur female oder male', () => {
    expect(parseGender('female')).toBe('female');
    expect(parseGender('male')).toBe('male');
    expect(parseGender('divers')).toBeNull();
    expect(parseGender(null)).toBeNull();
    expect(parseGender(undefined)).toBeNull();
  });
});
