import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppLanguage,
  LanguageMetadata,
  SUPPORTED_LANGUAGES,
  TranslationKey,
  getLanguageMetadata,
  translateBetStatus,
  translateBetType,
  translateText,
} from '../i18n/translations';

interface LanguageState {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'fr',
      setLanguage: (language: AppLanguage) => {
        const isSupported = SUPPORTED_LANGUAGES.some((item) => item.code === language);
        set({ language: isSupported ? language : 'fr' });
      },
    }),
    {
      name: 'xbet_app_language_storage_v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        language: state.language,
      }),
    }
  )
);

export interface UseTranslationResult {
  language: AppLanguage;
  locale: string;
  languageMeta: LanguageMetadata;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  translateStatus: (status?: string, variant?: 'ticket' | 'event') => string;
  translateType: (type?: string) => string;
}

export function useTranslation(): UseTranslationResult {
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const languageMeta = getLanguageMetadata(language);

  return {
    language,
    locale: languageMeta.locale,
    languageMeta,
    setLanguage,
    t: (key: TranslationKey, params?: Record<string, string | number>) =>
      translateText(language, key, params),
    translateStatus: (status?: string, variant: 'ticket' | 'event' = 'ticket') =>
      translateBetStatus(status, language, variant),
    translateType: (type?: string) => translateBetType(type, language),
  };
}
