import { Languages } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-edge bg-white/[0.03] px-3 py-2 text-sm font-bold text-ink-muted transition hover:border-cyan/50 hover:text-ink ${className}`}
      aria-label={t.common.switchLanguage}
    >
      <Languages className="h-4 w-4" />
      {lang === 'ar' ? 'EN' : 'عربي'}
    </button>
  );
}
