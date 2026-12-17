import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ar } from './ar';
import { en, type Dict } from './en';

export type Lang = 'ar' | 'en';

const DICTS: Record<Lang, Dict> = { ar, en };
const KEY = 'mangawy_lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // storage blocked: fall through
  }
  return navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

interface I18n {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  t: Dict;
  setLang: (lang: Lang) => void;
  /** Numbers with Latin digits in both languages. */
  num: (n: number, options?: Intl.NumberFormatOptions) => string;
  money: (egp: number) => string;
  date: (ms: number) => string;
  ago: (ms: number) => string;
}

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const value = useMemo<I18n>(() => {
    const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
    const t = DICTS[lang];
    const nf = (o?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, o);
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return {
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      t,
      setLang: setLangState,
      num: (n, o) => nf(o).format(n),
      money: (egp) => `${nf({ maximumFractionDigits: 2 }).format(egp)} ${t.common.egp}`,
      date: (ms) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(ms),
      ago: (ms) => {
        const min = Math.round((ms - Date.now()) / 60000);
        if (Math.abs(min) < 60) return rtf.format(min, 'minute');
        const h = Math.round(min / 60);
        if (Math.abs(h) < 24) return rtf.format(h, 'hour');
        return rtf.format(Math.round(h / 24), 'day');
      },
    };
  }, [lang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
