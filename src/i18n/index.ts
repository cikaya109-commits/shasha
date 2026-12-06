import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';

import { FALLBACK_LANGUAGE, pickInitialLanguage, type Language } from './languages';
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

export default i18n;
