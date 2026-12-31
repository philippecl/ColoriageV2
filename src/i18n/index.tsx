import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Lang } from '../types';
import { getStoredLang, setStoredLang } from '../lib/cache';
import { fr, type Translations } from './fr';
import { nl } from './nl';

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  defaultLang = 'fr',
  children,
}: {
  defaultLang?: Lang;
  children: ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>(() => getStoredLang() ?? defaultLang);

  const setLang = (next: Lang) => {
    setLangState(next);
    setStoredLang(next);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = lang === 'nl' ? nl : fr;
  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
