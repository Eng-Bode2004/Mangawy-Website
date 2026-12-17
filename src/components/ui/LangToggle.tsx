import { Languages } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-edge bg-white/[0.03] px-2.5 py-2 text-sm font-bold sm:px-3 text-ink-muted transition hover:border-cyan/50 hover:text-ink ${className}`}
      aria-label={t.common.switchLanguage}
    >
      <Languages className="hidden h-4 w-4 sm:block" />
      {lang === 'ar' ? 'EN' : 'عربي'}
    </button>
  );
}
