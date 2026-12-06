/**
 * Länder mit Flagge und Namen in der App-Sprache, Sprachen in ihrem
 * eigenen Namen («Deutsch», «Türkçe», «العربية»), damit sie jede Person erkennt.
 */
import countries from 'i18n-iso-countries';
import ar from 'i18n-iso-countries/langs/ar.json';
import de from 'i18n-iso-countries/langs/de.json';
import en from 'i18n-iso-countries/langs/en.json';
import fr from 'i18n-iso-countries/langs/fr.json';
import id from 'i18n-iso-countries/langs/id.json';
import tr from 'i18n-iso-countries/langs/tr.json';
import ur from 'i18n-iso-countries/langs/ur.json';

for (const l of [ar, de, en, fr, id, tr, ur]) countries.registerLocale(l);

/** Flagge aus dem Länderkürzel (CH → 🇨🇭). */
export function flagOf(iso: string): string {
  return iso
    .toUpperCase()
    .replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));
}

export function countryName(iso: string, lang: string): string {
  return countries.getName(iso, lang) ?? countries.getName(iso, 'en') ?? iso;
}

export type CountryOption = { iso: string; name: string; flag: string };

export function countryOptions(lang: string): CountryOption[] {
  return Object.keys(countries.getAlpha2Codes())
    .map((iso) => ({ iso, name: countryName(iso, lang), flag: flagOf(iso) }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

/** Suche ohne Rücksicht auf Gross-/Kleinschreibung und Akzente. */
export function matchesSearch(name: string, query: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return norm(name).includes(norm(query.trim()));
}

/** Häufige Sprachen der Zielgruppe, im eigenen Namen. */
export const LANGUAGE_OPTIONS: { code: string; name: string }[] = [
  { code: 'de', name: 'Deutsch' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'it', name: 'Italiano' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'sv', name: 'Svenska' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'ar', name: 'العربية' },
  { code: 'ur', name: 'اردو' },
  { code: 'fa', name: 'فارسی' },
  { code: 'ps', name: 'پښتو' },
  { code: 'ku', name: 'Kurdî' },
  { code: 'sq', name: 'Shqip' },
  { code: 'bs', name: 'Bosanski' },
  { code: 'mk', name: 'Македонски' },
  { code: 'ru', name: 'Русский' },
  { code: 'az', name: 'Azərbaycan' },
  { code: 'uz', name: 'Oʻzbek' },
  { code: 'kk', name: 'Қазақ' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Bahasa Melayu' },
  { code: 'so', name: 'Soomaali' },
  { code: 'sw', name: 'Kiswahili' },
  { code: 'am', name: 'አማርኛ' },
  { code: 'ti', name: 'ትግርኛ' },
  { code: 'ha', name: 'Hausa' },
  { code: 'wo', name: 'Wolof' },
  { code: 'ber', name: 'Tamaziɣt' },
];
