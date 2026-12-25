import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, Clapperboard, Compass, Film, History, Home, LogOut, Menu, MessagesSquare, Package, ShoppingBag, Store, Sparkles, Trophy, Tv, UserRound, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/i18n/I18nProvider';
import { useTitlesText } from '@/i18n/titles';
import { useShoppingText } from '@/i18n/shopping';
import { useCommunityText } from '@/i18n/community';
import { useCreatorsText } from '@/i18n/creators';
import { live } from '@/api/live';
import { useLive } from '@/hooks/useLive';
import { useCommunityConnection, useUnread } from '@/lib/community';
import { MawyChat } from './MawyChat';
import { useSession, useSignOut } from '@/lib/session';
import { arena, useArena, useArenaEvents, type ArenaEvent } from '@/lib/arena';
import { useArenaText } from '@/i18n/arena';
import { levelFor } from '@/data/ranking';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { useToast } from '@/components/ui/Feedback';
import { TourHost } from '@/components/tour/TourHost';
import { Avatar } from './Avatar';

export function useNav() {
  const { t } = useI18n();
  const tt = useTitlesText();
  const st = useShoppingText();
  const ct = useCommunityText();
  const cr = useCreatorsText();
  return [
    { to: '/app', end: true, icon: Home, label: t.app.nav.home },
    { to: '/app/series', icon: Tv, label: tt.nav.series },
    { to: '/app/movies', icon: Film, label: tt.nav.movies },
    { to: '/app/discover', icon: Compass, label: tt.nav.discover },
    { to: '/app/manga', icon: BookOpen, label: t.app.nav.manga },
    { to: '/app/creators', icon: Sparkles, label: cr.nav },
    { to: '/app/community', icon: MessagesSquare, label: ct.nav },
    { to: '/app/arena', icon: Trophy, label: t.app.nav.community },
    { to: '/app/shops', icon: ShoppingBag, label: t.app.nav.shops },
    { to: '/app/orders', icon: Package, label: st.nav },
    { to: '/app/history', icon: History, label: t.app.nav.history },
    { to: '/app/profile', icon: UserRound, label: t.app.nav.profile },
  ];
}

function XpWidget() {
  const { t, num } = useI18n();
  const { me } = useArena();
  const xp = me?.xp ?? 0;
  const lv = levelFor(xp);
  return (
    <NavLink to="/app/arena" className="glass-edge block p-3.5 transition hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <span className="font-hud text-[11px] uppercase tracking-[0.18em] text-ink-muted">{me ? `${t.app.level} ${num(lv.number)}` : t.app.nav.community}</span>
        <span className="text-lg">{me ? lv.level.emoji : '🏆'}</span>
      </div>
      <p className="mt-0.5 font-extrabold">{me ? t.ranks[lv.level.tier] : '…'}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-plasma to-orange" style={{ width: `${lv.progress * 100}%` }} />
      </div>
      <p dir="ltr" className="mt-1 text-end font-hud text-[10px] text-ink-dim">
        {me ? num(xp) : '…'}{me && lv.next ? ` / ${num(lv.next.minXp)}` : ''} XP
      </p>
    </NavLink>
  );
}

/** What is waiting: unread community messages, or duels to play. */
function NavBadge({ of, className = '' }: { of: 'community' | 'arena' | 'both'; className?: string }) {
  const unread = useUnread();
  const duels = useArena().me?.duelsWaiting ?? 0;
  const n = (of === 'arena' ? 0 : unread) + (of === 'community' ? 0 : duels);
  return n ? <span data-testid="nav-unread" className={`grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1.5 text-[11px] font-black leading-none text-void ${className}`}>{n > 99 ? '99+' : n}</span> : null;
}

/** Live messages and duel news, on every page but the player and the reader. */
function LiveNews() {
  useCommunityConnection();
  const { toast: news } = useArenaText().duel;
  const toast = useToast();
  const { pathname } = useLocation();
  useArenaEvents(
    useCallback(
      (e: ArenaEvent | null) => {
        if (!e) return arena.ensure();
        void arena.refresh();
        // The duel's own page shows it already.
        if (!e.duelId || !pathname.endsWith(e.duelId)) toast(news[e.what]);
      },
      [news, toast, pathname],
    ),
  );
  return null;
}

export function AppShell() {
  const { t } = useI18n();
  const { account } = useSession();
  const signOut = useSignOut();
  const nav = useNav();
  useLive();
  const { myStudio } = useCreatorsText();
  // A studio and a shop can belong to the same person.
  const mine = [...(live.isCreator || account?.role === 'creator' ? [{ to: '/studio', icon: Clapperboard, label: myStudio }] : []), ...(account?.role === 'merchant' ? [{ to: '/merchant', icon: Store, label: t.app.nav.myShop }] : [])];
  const location = useLocation();
  const immersive = /\/(watch|read)\//.test(location.pathname);
  const inChat = /^\/app\/community/.test(location.pathname);
  const [more, setMore] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    setMore(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [more]);

  // Phone tab bar: the main five, and "More" for the rest.
  const TABS = ['/app', '/app/series', '/app/movies', '/app/discover', '/app/manga'];
  const moreItems = nav.filter((n) => !TABS.includes(n.to));
  const inMore = moreItems.some((n) => location.pathname.startsWith(n.to));

  if (immersive) return <TourHost kind="fan"><Outlet /></TourHost>;

  return (
    <div className="relative isolate min-h-screen lg:ps-64">
      <div className="aurora" aria-hidden="true">
        <div className="aurora-grid" />
      </div>
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-white/[0.07] bg-void/45 px-4 py-5 backdrop-blur-2xl backdrop-saturate-150 lg:flex">
        <Logo to="/app" />
        <nav className="-me-2 mt-6 min-h-0 flex-1 space-y-0.5 slim-scroll overflow-y-auto pb-3 pe-2 [@media(min-height:860px)]:space-y-1">
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2 text-[15px] font-bold transition [@media(min-height:860px)]:py-2.5 ${isActive ? 'border border-orange/30 bg-gradient-to-r from-orange/20 via-orange/[0.06] to-transparent text-ink shadow-[0_0_24px_-8px_rgba(255,122,26,.7)] rtl:bg-gradient-to-l' : 'border border-transparent text-ink-muted hover:border-white/[0.08] hover:bg-white/[0.05] hover:text-ink'}`
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
              {to === '/app/community' && <NavBadge of="community" className="ms-auto" />}
              {to === '/app/arena' && <NavBadge of="arena" className="ms-auto" />}
            </NavLink>
          ))}
          {mine.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className="!mt-3 flex items-center gap-3 rounded-xl border border-orange/30 px-3 py-2.5 text-[15px] font-bold text-plasma hover:bg-orange/10">
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </NavLink>
          ))}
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
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.07] bg-void/50 px-4 py-3 backdrop-blur-2xl backdrop-saturate-150 lg:hidden">
        <Logo to="/app" compactOnPhone={mine.length > 0} />
        <div className="flex items-center gap-2">
          {mine.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className="grid h-10 w-10 place-items-center rounded-xl border border-orange/30 text-plasma" aria-label={label}>
              <Icon className="h-4 w-4" />
            </NavLink>
          ))}
          <LangToggle />
          <NavLink to="/app/profile" aria-label={t.app.nav.profile}>
            {account && <Avatar account={account} size={38} />}
          </NavLink>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:pt-6 lg:pb-12 lg:pt-10">
        <TourHost kind="fan"><Outlet /></TourHost>
      </main>

      {/* Phone "More" sheet: everything the tab bar has no room for */}
      {more && (
        <div className="fixed inset-0 z-[45] lg:hidden" role="dialog" aria-modal="true" aria-label={t.app.nav.more}>
          <button type="button" className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label={t.app.nav.more} onClick={() => setMore(false)} />
          <div className="glass-edge absolute inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] max-h-[70vh] overflow-y-auto bg-void/70 p-3 shadow-2xl">
            <div className="grid grid-cols-2 gap-2">
              {moreItems.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => `flex items-center gap-2.5 rounded-xl border px-3 py-3 text-sm font-bold transition ${isActive ? 'border-orange/40 bg-orange/10 text-ink' : 'border-edge text-ink-muted hover:text-ink'}`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{label}</span>
                  {to === '/app/community' && <NavBadge of="community" className="ms-auto" />}
                  {to === '/app/arena' && <NavBadge of="arena" className="ms-auto" />}
                </NavLink>
              ))}
              {mine.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to} className="flex items-center gap-2.5 rounded-xl border border-orange/30 px-3 py-3 text-sm font-bold text-plasma">
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
            <div className="mt-3">
              <XpWidget />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <LangToggle className="flex-1 justify-center" />
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-edge text-sm font-bold text-ink-muted hover:border-magenta/50 hover:text-magenta"
              >
                <LogOut className="h-4 w-4 rtl:-scale-x-100" />
                {t.app.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Phone tab bar */}
      <nav className="glass-edge fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[46] flex justify-between bg-void/60 px-1 py-1.5 lg:hidden">
        {nav.filter((n) => TABS.includes(n.to)).map(({ to, end, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition min-[380px]:text-[11px] ${isActive && !more ? 'bg-orange/15 text-orange shadow-[0_0_18px_-6px_rgba(255,122,26,.8)]' : 'text-ink-dim'}`}>
            <Icon className="h-5 w-5" />
            <span className="max-w-full truncate">{label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMore((m) => !m)}
          aria-expanded={more}
          className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold min-[380px]:text-[11px] ${more || inMore ? 'text-orange' : 'text-ink-dim'}`}
        >
          {more ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          <span className="max-w-full truncate">{t.app.nav.more}</span>
          {!more && <NavBadge of="both" className="absolute end-1 top-0" />}
        </button>
      </nav>

      <LiveNews />
      {/* Its button would cover the message box. */}
      {!inChat && <MawyChat />}
    </div>
  );
}
