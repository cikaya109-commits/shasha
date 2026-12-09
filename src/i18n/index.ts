import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import { FALLBACK_LANGUAGE, isSupportedLanguage, pickInitialLanguage, type Language } from './languages';
import de from './locales/de.json';
import en from './locales/en.json';
import fr from './locales/fr.json';
import tr from './locales/tr.json';
import ar from './locales/ar.json';
import ur from './locales/ur.json';
import id from './locales/id.json';

export const resources: Record<Language, { translation: typeof de }> = {
  de: { translation: de },
  en: { translation: en },
  fr: { translation: fr },
  tr: { translation: tr },
  ar: { translation: ar },
  ur: { translation: ur },
  id: { translation: id },
};

const deviceLanguages = getLocales().map((l) => l.languageCode);

i18n.use(initReactI18next).init({
  resources,
  lng: pickInitialLanguage(deviceLanguages),
  fallbackLng: FALLBACK_LANGUAGE,
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Gewählte Sprache auf dem Handy merken (sonst gilt nach jedem Neustart wieder die Handy-Sprache)
const LANGUAGE_KEY = 'shayra.language';
const isLanguage = (v: unknown): v is Language => typeof v === 'string' && isSupportedLanguage(v);
AsyncStorage.getItem(LANGUAGE_KEY)
  .then((saved) => {
    if (isLanguage(saved) && saved !== i18n.language) i18n.changeLanguage(saved);
  })
  .catch(() => undefined)
  .finally(() => {
    i18n.on('languageChanged', (lng) => {
      if (isLanguage(lng)) AsyncStorage.setItem(LANGUAGE_KEY, lng).catch(() => undefined);
    });
  });

export default i18n;
