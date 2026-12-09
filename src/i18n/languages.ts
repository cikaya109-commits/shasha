/** Die 7 Sprachen aus SPEC.md. Reihenfolge = Reihenfolge der Sprachwahl. */
export const LANGUAGES = ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Sprachen, die von rechts nach links geschrieben werden. */
const RTL_LANGUAGES: readonly Language[] = ['ar', 'ur'];

export const FALLBACK_LANGUAGE: Language = 'en';

export function isSupportedLanguage(code: string | null | undefined): code is Language {
  return !!code && (LANGUAGES as readonly string[]).includes(code);
}

export function isRTL(language: Language): boolean {
  return RTL_LANGUAGES.includes(language);
}

/**
 * Wählt die Startsprache aus den Handy-Sprachen (wichtigste zuerst).
 * Ist keine davon unterstützt, wird Englisch genommen.
 */
export function pickInitialLanguage(deviceLanguageCodes: readonly (string | null | undefined)[]): Language {
  for (const code of deviceLanguageCodes) {
    const short = code?.toLowerCase().split(/[-_]/)[0];
    if (isSupportedLanguage(short)) return short;
  }
  return FALLBACK_LANGUAGE;
}

/** Namen der Sprachen in ihrer eigenen Sprache (für Bildschirmleser bei der Sprachwahl). */
export const LANGUAGE_NAMES: Record<Language, string> = {
  de: 'Deutsch',
  en: 'English',
  fr: 'Français',
  tr: 'Türkçe',
  ar: 'العربية',
  ur: 'اردو',
  id: 'Bahasa Indonesia',
};
