import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from '@/auth/AuthContext';
import en from '@/i18n/translations/en';
import fr from '@/i18n/translations/fr';
import ar from '@/i18n/translations/ar';
import wo from '@/i18n/translations/wo';

type Language = 'en' | 'fr' | 'ar' | 'wo';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const translations = { en, fr, ar, wo };
const STORAGE_KEY = 'XamSaDine-language';

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  const readStored = (): Language => {
    if (typeof window !== 'undefined') {
      // Explicit ?lang= (hreflang targets) wins over any stored preference.
      const param = new URLSearchParams(window.location.search).get('lang');
      if (param === 'en' || param === 'fr' || param === 'ar' || param === 'wo') return param;

      const saved = (localStorage.getItem(STORAGE_KEY) ??
        localStorage.getItem('GëstuSaDine-language')) as Language | null;
      if (saved && ['en', 'fr', 'ar', 'wo'].includes(saved)) return saved;

      // No saved preference — follow the browser so French visitors land in French.
      const browserLanguage = navigator.language?.toLowerCase() ?? '';
      if (browserLanguage.startsWith('fr')) return 'fr';
      if (browserLanguage.startsWith('ar')) return 'ar';
      if (browserLanguage.startsWith('wo')) return 'wo';
    }
    return 'en';
  };

  const [language, setLanguageState] = useState<Language>(readStored);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, language);
    }
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const t = (key: string, params?: Record<string, string | number>): string => {
    const current = (translations as Record<string, Record<string, string>>)[language];
    const translate = (dict?: Record<string, string>) => {
      const value = dict?.[key];
      if (!value) return undefined;
      if (!params) return value;
      return Object.keys(params).reduce((acc, paramKey) => {
        const token = `{${paramKey}}`;
        return acc.replace(token, String(params[paramKey]));
      }, value);
    };

    const currentValue = translate(current);
    if (currentValue) return currentValue;

    const fallback = (translations as Record<string, Record<string, string>>).en;
    const fallbackValue = translate(fallback);
    if (fallbackValue) return fallbackValue;
    
    return key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
