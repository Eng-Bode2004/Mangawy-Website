import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, Compass, Film, History, Home, LogOut, ShieldCheck, ShoppingBag, Store, Trophy, Tv, UserRound } from 'lucide-react';
import { useEffect } from 'react';
import { useI18n } from '@/i18n/I18nProvider';
import { useTitlesText } from '@/i18n/titles';
import { MawyChat } from './MawyChat';
import { useSession, useSignOut } from '@/lib/session';
import { useProgress } from '@/lib/progress';
import { levelFor } from '@/data/ranking';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { Avatar } from './Avatar';

export function useNav() {
  const { t } = useI18n();
  const tt = useTitlesText();
  return [
    { to: '/app', end: true, icon: Home, label: t.app.nav.home },
    { to: '/app/series', icon: Tv, label: tt.nav.series },
    { to: '/app/movies', icon: Film, label: tt.nav.movies },
    { to: '/app/discover', icon: Compass, label: tt.nav.discover },
    { to: '/app/manga', icon: BookOpen, label: t.app.nav.manga },
    { to: '/app/community', icon: Trophy, label: t.app.nav.community },
    { to: '/app/shops', icon: ShoppingBag, label: t.app.nav.shops },
    { to: '/app/history', icon: History, label: t.app.nav.history },
    { to: '/app/profile', icon: UserRound, label: t.app.nav.profile },
  ];
}

function XpWidget() {
  const { t, num } = useI18n();
  const { progress, version } = useProgress();
  void version;
  const xp = progress.xp();
  const lv = levelFor(xp);
  return (
    <NavLink to="/app/community" className="block rounded-2xl border border-edge bg-deep/70 p-3.5 transition hover:border-orange/40">
      <div className="flex items-center justify-between">
        <span className="font-hud text-[11px] uppercase tracking-[0.18em] text-ink-muted">{t.app.level} {lv.number}</span>
        <span className="text-lg">{lv.level.emoji}</span>
      </div>
      <p className="mt-0.5 font-extrabold">{t.ranks[lv.level.tier]}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-plasma to-orange" style={{ width: `${lv.progress * 100}%` }} />
      </div>
      <p dir="ltr" className="mt-1 text-end font-hud text-[10px] text-ink-dim">
        {num(xp)}{lv.next ? ` / ${num(lv.next.minXp)}` : ''} XP
      </p>
    </NavLink>
  );
}

export function AppShell() {
  const { t } = useI18n();
  const { account } = useSession();
  const signOut = useSignOut();
  const nav = useNav();
  const location = useLocation();
  const immersive = /\/(watch|read)\//.test(location.pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (immersive) return <Outlet />;

  return (
    <div className="min-h-screen lg:ps-64">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-white/[0.06] bg-deep/80 px-4 py-5 backdrop-blur-xl lg:flex">
        <Logo to="/app" />
        <nav className="mt-8 flex-1 space-y-1">
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-bold transition ${isActive ? 'bg-orange/15 text-ink shadow-[inset_3px_0_0_#FF7A1A] rtl:shadow-[inset_-3px_0_0_#FF7A1A]' : 'text-ink-muted hover:bg-white/[0.04] hover:text-ink'}`
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </NavLink>
          ))}
          {account?.role === 'merchant' && (
            <NavLink to="/merchant" className="mt-4 flex items-center gap-3 rounded-xl border border-orange/30 px-3 py-2.5 text-[15px] font-bold text-plasma hover:bg-orange/10">
              <Store className="h-[18px] w-[18px]" />
              {t.app.nav.myShop}
            </NavLink>
          )}
          {account?.role === 'admin' && (
            <NavLink to="/admin" className="mt-4 flex items-center gap-3 rounded-xl border border-cyan/30 px-3 py-2.5 text-[15px] font-bold text-cyan hover:bg-cyan/10">
              <ShieldCheck className="h-[18px] w-[18px]" />
              {t.app.nav.admin}
            </NavLink>
          )}
        </nav>
        <XpWidget />
        <div className="mt-4 flex items-center gap-2">
          <LangToggle className="flex-1 justify-center" />
          <button type="button" onClick={() => void signOut()} className="grid h-10 w-10 place-items-center rounded-xl border border-edge text-ink-muted hover:border-magenta/50 hover:text-magenta" aria-label={t.app.signOut}>
            <LogOut className="h-4 w-4 rtl:-scale-x-100" />
          </button>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-void/80 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Logo to="/app" />
        <div className="flex items-center gap-2">
          {account?.role === 'merchant' && (
            <NavLink to="/merchant" className="grid h-10 w-10 place-items-center rounded-xl border border-orange/30 text-plasma" aria-label={t.app.nav.myShop}>
              <Store className="h-4 w-4" />
            </NavLink>
          )}
          <LangToggle />
          <NavLink to="/app/profile" aria-label={t.app.nav.profile}>
            {account && <Avatar account={account} size={38} />}
          </NavLink>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-8 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>

      {/* Phone tab bar */}
      <nav className="fixed inset-x-3 bottom-3 z-30 flex justify-between rounded-2xl border border-white/[0.08] bg-deep/90 px-2 py-1.5 backdrop-blur-xl lg:hidden">
        {nav.filter((n) => ['/app', '/app/series', '/app/movies', '/app/discover', '/app/manga'].includes(n.to)).map(({ to, end, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold ${isActive ? 'text-orange' : 'text-ink-dim'}`}>
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </nav>

      <MawyChat />
    </div>
  );
}
