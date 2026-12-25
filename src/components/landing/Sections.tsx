import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  BookOpen,
  Bot,
  Compass,
  Download,
  MessagesSquare,
  PackagePlus,
  Play,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Trophy,
  UserRound,
  Clapperboard,
} from 'lucide-react';
import { useCreatorsText } from '@/i18n/creators';
import { APP_DOWNLOAD_URL } from '@/api/app';
import { useAppRelease } from '@/hooks/useAppRelease';
import { useI18n } from '@/i18n/I18nProvider';
import { ART } from '@/data/catalog';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { useSession, homeFor } from '@/lib/session';

/** Fades `[data-reveal]` children in as they scroll into view (CSS transitions, see index.css). */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = [...el.querySelectorAll<HTMLElement>('[data-reveal]')];
    if (!('IntersectionObserver' in window)) {
      items.forEach((i) => i.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const node = e.target as HTMLElement;
          node.style.transitionDelay = `${Math.min(items.indexOf(node), 6) * 70}ms`;
          node.classList.add('in');
          io.unobserve(node);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, []);
  return ref;
}

export function SiteHeader() {
  const { t } = useI18n();
  const { account } = useSession();
  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div className="mx-3 mt-3 flex max-w-7xl items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-void/50 px-3 py-2 backdrop-blur-xl sm:mx-6 sm:gap-3 sm:px-5 sm:py-2.5 xl:mx-auto">
        <Logo compactOnPhone />
        <nav className="hidden items-center gap-6 text-sm font-semibold text-ink-muted md:flex">
          <a href="#classes" className="hover:text-ink">{t.nav.classes}</a>
          <a href="#quests" className="hover:text-ink">{t.nav.features}</a>
          <a href="#merchants" className="hover:text-ink">{t.nav.merchants}</a>
          <a href="#app" className="hover:text-ink">{t.nav.app}</a>
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <LangToggle />
          {account ? (
            <Link to={homeFor(account)} className="btn-primary whitespace-nowrap px-3 py-2 text-xs sm:px-4">
              {t.nav.continue}
            </Link>
          ) : (
            <>
              <Link to="/login" className="whitespace-nowrap px-1.5 py-2 text-xs font-bold text-ink-muted hover:text-ink sm:px-3 sm:text-sm">
                {t.nav.login}
              </Link>
              <Link to="/signup" className="btn-primary whitespace-nowrap px-3 py-2 text-xs sm:px-4">
                {t.nav.signup}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between font-hud text-[11px] uppercase tracking-[0.16em] text-ink-muted">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function ClassSelect() {
  const { t } = useI18n();
  const creators = useCreatorsText();
  const ref = useReveal<HTMLElement>();
  const classes = [
    { key: 'otaku', to: '/signup?role=user', icon: UserRound, art: ART.eren, accent: 'from-cyan/30', glow: 'hover:shadow-neon-cyan', bar: 'bg-cyan', c: t.classes.otaku },
    { key: 'merchant', to: '/signup?role=merchant', icon: Store, art: ART.chest, accent: 'from-orange/30', glow: 'hover:shadow-neon', bar: 'bg-orange', c: t.classes.merchant },
    { key: 'creator', to: '/signup?role=creator', icon: Clapperboard, art: null, accent: 'from-[#8B5CF6]/40', glow: 'hover:shadow-[0_0_30px_rgba(139,92,246,.45)]', bar: 'bg-[#8B5CF6]', c: creators.class },
  ];
  return (
    <section ref={ref} id="classes" className="relative overflow-hidden px-5 py-28 sm:px-10">
      <div className="absolute inset-x-[-30%] bottom-0 h-1/2 grid-floor opacity-30" />
      <div className="relative mx-auto max-w-6xl">
        <p data-reveal className="hud-label text-center">{t.classes.kicker}</p>
        <h2 data-reveal className="mt-3 text-center font-display text-4xl font-black sm:text-5xl">{t.classes.title}</h2>
        <p data-reveal className="mx-auto mt-4 max-w-2xl text-center text-lg text-ink-muted">{t.classes.copy}</p>
        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {classes.map(({ key, to, icon: Icon, art, accent, glow, bar, c }) => (
            <Link key={key} to={to} data-reveal className={`group panel brackets cut relative overflow-hidden p-7 transition duration-500 hover:-translate-y-1 ${glow}`}>
              <div className={`absolute inset-0 bg-gradient-to-br ${accent} to-transparent opacity-60 transition group-hover:opacity-100`} />
              {art ? (
                <img src={art} alt="" className="pointer-events-none absolute -bottom-6 end-[-1.5rem] h-56 w-56 object-contain opacity-80 drop-shadow-[0_20px_40px_rgba(0,0,0,.6)] transition duration-700 group-hover:scale-110 sm:h-64 sm:w-64 lg:h-52 lg:w-52" />
              ) : (
                <Icon strokeWidth={0.7} className="pointer-events-none absolute -bottom-8 end-[-1.5rem] h-56 w-56 -rotate-12 text-[#B79CFF] opacity-60 drop-shadow-[0_0_30px_rgba(139,92,246,.8)] transition duration-700 group-hover:-rotate-6 group-hover:scale-110 lg:h-52 lg:w-52" />
              )}
              <div className="relative max-w-[60%] lg:max-w-[68%]">
                <span className="grid h-12 w-12 place-items-center rounded-xl border border-white/10 bg-void/60">
                  <Icon className="h-6 w-6" />
                </span>
                <p className="mt-5 hud-label">{c.tag}</p>
                <h3 className="mt-1 font-display text-3xl font-black">{c.name}</h3>
                <p className="mt-3 text-ink-muted">{c.copy}</p>
                <div className="mt-6 space-y-3">
                  {c.stats.map(([label, value]) => (
                    <StatBar key={label} label={label} value={value} color={bar} />
                  ))}
                </div>
                <span className="mt-7 inline-flex items-center gap-2 font-display text-sm font-bold uppercase tracking-[0.18em] text-ink group-hover:text-plasma">
                  {c.cta} →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Quests() {
  const { t } = useI18n();
  const ref = useReveal<HTMLElement>();
  const icons = [BookOpen, Play, Compass, Trophy, MessagesSquare, ShoppingBag, Bot];
  return (
    <section ref={ref} id="quests" className="px-5 py-24 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <p data-reveal className="hud-label">{t.quests.kicker}</p>
        <h2 data-reveal className="mt-3 max-w-2xl font-display text-4xl font-black sm:text-5xl">{t.quests.title}</h2>
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.quests.items.map((q, i) => {
            const Icon = icons[i];
            return (
              <div key={q.title} data-reveal className="panel group p-6 transition hover:border-orange/40">
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange/10 text-orange transition group-hover:bg-orange group-hover:text-void">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-hud text-xs tracking-[0.2em] text-ink-dim">Q-{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-5 text-xl font-extrabold">{q.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-muted">{q.copy}</p>
                {q.tag && <span className="mt-4 inline-block rounded-full bg-cyan/10 px-2.5 py-1 font-hud text-[10px] uppercase tracking-[0.18em] text-cyan">{q.tag}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function MerchantFlow() {
  const { t } = useI18n();
  const ref = useReveal<HTMLElement>();
  const icons = [Store, ShieldCheck, PackagePlus, Smartphone];
  return (
    <section ref={ref} id="merchants" className="relative overflow-hidden px-5 py-24 sm:px-10">
      <div className="absolute -top-40 start-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-orange/10 blur-[120px]" />
      <div className="relative mx-auto max-w-6xl">
        <div className="grid grid-cols-1 items-end gap-6 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p data-reveal className="hud-label">{t.merchantFlow.kicker}</p>
            <h2 data-reveal className="mt-3 font-display text-4xl font-black sm:text-5xl">{t.merchantFlow.title}</h2>
            <p data-reveal className="mt-4 max-w-xl text-lg text-ink-muted">{t.merchantFlow.copy}</p>
          </div>
          <div data-reveal className="md:text-end">
            <Link to="/signup?role=merchant" className="btn-primary px-7 py-4">
              <Store className="h-4 w-4" />
              {t.merchantFlow.cta}
            </Link>
          </div>
        </div>
        <ol className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-4">
          {t.merchantFlow.steps.map((s, i) => {
            const Icon = icons[i];
            return (
              <li key={s.title} data-reveal className="panel relative p-6">
                <span className="font-display text-5xl font-black text-white/[0.06]">{i + 1}</span>
                <span className="absolute end-5 top-5 grid h-10 w-10 place-items-center rounded-xl border border-edge text-plasma">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-2 text-lg font-extrabold">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{s.copy}</p>
              </li>
            );
          })}
        </ol>
        <p data-reveal className="mt-6 flex items-center gap-2 text-sm text-ink-muted">
          <BadgeCheck className="h-4 w-4 text-mint" />
          {t.merchantFlow.note}
        </p>
      </div>
    </section>
  );
}

/** The Android app. The download is always the newest version published in the Admin Dashboard. */
export function AppCta() {
  const { t, lang, num } = useI18n();
  const release = useAppRelease();
  const news = release && (lang === 'ar' ? (release.notesAr ?? release.notes) : (release.notes ?? release.notesAr));
  const ref = useReveal<HTMLElement>();
  return (
    <section ref={ref} id="app" className="px-5 py-24 sm:px-10">
      <div className="panel-glow cut relative mx-auto grid grid-cols-1 max-w-6xl items-center gap-10 overflow-hidden p-8 sm:p-12 md:grid-cols-2">
        <div className="absolute inset-0 bg-[url('/art/home_sky.jpg')] bg-cover bg-center opacity-[0.12]" />
        <div className="relative">
          <p data-reveal className="hud-label">{t.appCta.kicker}{release && <span className="text-mint"> · {t.appCta.now}</span>}</p>
          <h2 data-reveal className="mt-3 font-display text-4xl font-black">{release ? t.appCta.nowTitle : t.appCta.title}</h2>
          <p data-reveal className="mt-4 text-lg text-ink-muted">{t.appCta.copy}</p>
          <div data-reveal className="mt-8">
            {release ? (
              <>
                <a href={APP_DOWNLOAD_URL} data-testid="app-download" className="btn-primary w-full px-7 py-4 text-base sm:w-auto">
                  <Download className="h-5 w-5" /> {t.appCta.download}
                </a>
                <p className="mt-3 text-sm text-ink-muted">
                  {t.appCta.version(release.version, num(release.sizeBytes / 2 ** 20, { maximumFractionDigits: 0 }))} · {t.appCta.iosSoon}
                </p>
                <ol className="mt-6 space-y-2.5 text-sm text-ink-muted">
                  {t.appCta.steps.map((s, i) => (
                    <li key={s} className="flex gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-orange/15 font-hud text-xs text-orange">{num(i + 1)}</span>
                      <span className="pt-0.5">{s}</span>
                    </li>
                  ))}
                </ol>
                {news && (
                  <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <p className="text-sm font-extrabold text-plasma">{t.appCta.news}</p>
                    <p dir="auto" className="mt-1 whitespace-pre-line text-start text-sm text-ink-muted">{news}</p>
                  </div>
                )}
              </>
            ) : (
              release === null && (
                <>
                  <div className="flex flex-wrap gap-3">
                    <span className="btn-ghost cursor-default" aria-disabled="true">
                      <Smartphone className="h-4 w-4" /> {t.appCta.android}
                    </span>
                    <span className="btn-ghost cursor-default" aria-disabled="true">
                      <Smartphone className="h-4 w-4" /> {t.appCta.ios}
                    </span>
                  </div>
                  <p className="mt-3 font-hud text-xs uppercase tracking-[0.2em] text-ink-dim">{t.appCta.soon}</p>
                </>
              )
            )}
          </div>
        </div>
        <div data-reveal className="relative mx-auto w-56">
          <div className="relative aspect-[9/19] overflow-hidden rounded-[2.4rem] border-4 border-edge bg-deep shadow-neon">
            <img src="/art/auth_choice.gif" alt="" className="h-full w-full object-cover" loading="lazy" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-void to-transparent p-4 text-center">
              <img src={ART.logo} alt="" className="mx-auto h-10 w-10 rounded-xl" />
            </div>
          </div>
          <div className="absolute -inset-6 -z-10 rounded-full bg-orange/20 blur-3xl" />
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-white/[0.06] px-5 py-10 sm:px-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
        <Logo />
        <p className="text-sm text-ink-dim">© {new Date().getFullYear()} Mangawy · {t.footer.rights}</p>
        <div className="flex gap-5 text-sm text-ink-muted">
          <Link to="/login" className="hover:text-ink">{t.nav.login}</Link>
          <Link to="/signup?role=merchant" className="hover:text-ink">{t.footer.sell}</Link>
        </div>
      </div>
    </footer>
  );
}
