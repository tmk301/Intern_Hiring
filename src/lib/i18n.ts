import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import translationVI from "../locales/vi.json";
import translationEN from "../locales/en.json";

export const SUPPORTED_LANGUAGES = ["vi", "en"] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const resources = {
  vi: {
    translation: translationVI,
  },
  en: {
    translation: translationEN,
  },
} as const;

export const normalizeLanguage = (language?: string | null): AppLanguage =>
  language?.toLowerCase().startsWith("en") ? "en" : "vi";

export const getResolvedLanguage = (): AppLanguage =>
  normalizeLanguage(i18n.resolvedLanguage || i18n.language);

const syncDocumentLanguage = (language?: string | null) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalizeLanguage(language);
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    nonExplicitSupportedLngs: true,
    load: "languageOnly",
    fallbackLng: "vi",
    detection: {
      order: ["localStorage", "navigator", "htmlTag"],
      caches: ["localStorage"],
    },
    interpolation: {
      escapeValue: false,
    },
  });

syncDocumentLanguage(i18n.resolvedLanguage || i18n.language);
i18n.on("languageChanged", syncDocumentLanguage);

export default i18n;
