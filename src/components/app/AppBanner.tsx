import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { APP_DOWNLOAD_URL } from '@/api/app';
import { useAppRelease } from '@/hooks/useAppRelease';
import { useI18n } from '@/i18n/I18nProvider';

const CLOSED_KEY = 'mangawy_app_banner_closed';
const closedBuild = () => {
  try {
    return Number(localStorage.getItem(CLOSED_KEY) ?? 0);
  } catch {
    return 0;
  }
};

/** "The app is here" on the signed-in Home. Closing it hides it until the next version; iPhones cannot install it. */
export function AppBanner() {
  const { t, num } = useI18n();
  const release = useAppRelease();
  const [closed, setClosed] = useState(closedBuild);
  if (!release || release.build <= closed || /iPhone|iPad|iPod/.test(navigator.userAgent)) return null;
  const close = () => {
    setClosed(release.build);
    try {
      localStorage.setItem(CLOSED_KEY, String(release.build));
    } catch {
      // storage blocked: hidden until the page is loaded again
    }
  };
  return (
    <section className="panel-glow relative mt-5 overflow-hidden p-4 sm:p-5" data-testid="app-banner">
      <div className="pointer-events-none absolute -start-10 -top-16 h-48 w-48 rounded-full bg-orange/25 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4 pe-8 sm:pe-0">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-orange/30 bg-gradient-to-br from-orange/30 to-magenta/10 text-orange shadow-[0_0_24px_-6px_rgba(255,122,26,.7)]">
            <Smartphone className="h-7 w-7" />
          </span>
          <div className="min-w-0">
            <p className="hud-label flex items-center gap-2">
              <span className="h-1.5 w-1.5 animate-blink rounded-full bg-mint" /> {t.appCta.now}
            </p>
            <p className="mt-1 font-display text-lg font-black sm:text-xl">{t.appCta.nowTitle}</p>
            <p className="text-sm text-ink-muted">{t.appCta.version(release.version, num(release.sizeBytes / 2 ** 20, { maximumFractionDigits: 0 }))}</p>
          </div>
        </div>
        <a href={APP_DOWNLOAD_URL} className="btn-primary shrink-0">
          <Download className="h-4 w-4" /> {t.appCta.download}
        </a>
        <button type="button" onClick={close} aria-label={t.common.close} className="absolute -end-1 -top-1 grid h-9 w-9 place-items-center rounded-full text-ink-dim transition hover:text-ink sm:static">
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
