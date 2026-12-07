"use client";

import i18n from 'i18next';
import { initReactI18next, useTranslation as useReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import enTranslations from './en.json';
import mrTranslations from './mr.json';

if (!i18n.isInitialized) {
  i18n
    // Detect user language
    // learn more: https://github.com/i18next/i18next-browser-languageDetector
    .use(LanguageDetector)
    // pass the i18n instance to react-i18next.
    .use(initReactI18next)
    // init i18next
    // for all options read: https://www.i18next.com/overview/configuration-options
    .init({
      resources: {
        en: {
          translation: enTranslations
        },
        mr: {
          translation: mrTranslations
        }
      },
      fallbackLng: 'en',
      debug: process.env.NODE_ENV === 'development',
      interpolation: {
        escapeValue: false, // not needed for react as it escapes by default
      }
    });
}

// Export custom useTranslation hook compatible with the project's pages
export function useTranslation() {
  const { t, i18n: i18nInstance } = useReactI18next();
  const currentLang = (i18nInstance.resolvedLanguage || i18nInstance.language || 'en').startsWith('mr') ? 'mr' : 'en';

  return {
    t,
    i18n: i18nInstance,
    language: currentLang as 'mr' | 'en',
    setLanguage: (lng: string) => i18nInstance.changeLanguage(lng),
    translateUi: (text: string) => (i18nInstance.t(text) || text) as string,
  };
}

export default i18n;
