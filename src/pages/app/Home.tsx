import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Play, Trophy } from 'lucide-react';
import { api } from '@/api';
import { ANIME, MANGA } from '@/data/catalog';
import { WEEKLY_CHALLENGES, challengeProgress, levelFor } from '@/data/ranking';
import { useI18n } from '@/i18n/I18nProvider';
import { useSession } from '@/lib/session';
import { useProgress } from '@/lib/progress';
import { useApi } from '@/hooks/useApi';
import { MangaCard, SectionTitle } from '@/components/app/TitleCards';
import { LiveContinue } from './Watch';
import { TitleRow } from './Titles';
import { useTitlesText } from '@/i18n/titles';
import { ItemCard } from '@/components/app/ShopCards';

export default function Home() {
  const { t, dir, num } = useI18n();
  const tt = useTitlesText();
  const { account } = useSession();
  const { progress, version } = useProgress();
  void version;
  const { data: items } = useApi(() => api.items(), []);
  const { data: shops } = useApi(() => api.shops(), []);
  const xp = progress.xp();
  const lv = levelFor(xp);
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const hour = new Date().getHours();
  const hello = hour < 12 ? t.home.morning : hour < 18 ? t.home.afternoon : t.home.evening;
  const challengesDone = WEEKLY_CHALLENGES.filter((c) => challengeProgress(c, progress, ANIME) >= c.target).length;

  return (
    <div>
      {/* Player card */}
      <section className="panel-glow cut relative overflow-hidden p-6 sm:p-8">
        <img src="/art/profile_banner.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-void via-void/80 to-transparent rtl:bg-gradient-to-l" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="hud-label">{t.home.kicker}</p>
            <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">
              {t.home.greet(hello, account?.name.split(' ')[0] ?? '')}
            </h1>
            <p className="mt-2 max-w-lg text-ink-muted">{t.home.copy}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/app/series" className="btn-primary">
                <Play className="h-4 w-4 fill-current" /> {t.home.watch}
              </Link>
              <Link to="/app/manga" className="btn-ghost">{t.home.read}</Link>
            </div>
          </div>
          <Link to="/app/community" className="w-full rounded-2xl border border-edge bg-void/60 p-4 backdrop-blur sm:w-72">
            <div className="flex items-center justify-between">
              <span className="font-hud text-[11px] uppercase tracking-[0.18em] text-ink-muted">{t.app.level} {lv.number}</span>
              <span className="text-2xl">{lv.level.emoji}</span>
            </div>
            <p className="text-lg font-extrabold">{t.ranks[lv.level.tier]}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-plasma to-orange" style={{ width: `${lv.progress * 100}%` }} />
            </div>
            <p className="mt-2 flex items-center justify-between text-sm text-ink-muted">
              <span className="flex items-center gap-1.5"><Trophy className="h-4 w-4 text-plasma" /> {t.home.challenges(num(challengesDone), num(WEEKLY_CHALLENGES.length))}</span>
              <span dir="ltr" className="font-hud text-xs">{num(xp)} XP</span>
            </p>
          </Link>
        </div>
      </section>

      <LiveContinue title={t.home.resume} />

      <TitleRow kind="series" kicker={tt.series.kicker} title={t.home.popularAnime} seeAll={t.common.seeAll} />
      <TitleRow kind="movie" kicker={tt.movies.kicker} title={tt.movies.title} seeAll={t.common.seeAll} />

      <section className="mt-10">
        <SectionTitle kicker={t.home.mangaKicker} title={t.home.trendingManga} action={<Link to="/app/manga" className="flex items-center gap-1 text-sm font-bold text-plasma hover:underline">{t.common.seeAll} <Arrow className="h-4 w-4" /></Link>} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {MANGA.filter((m) => m.trending || m.isNew).slice(0, 6).map((m) => <MangaCard key={m.id} manga={m} />)}
        </div>
      </section>

      {!!items?.length && (
        <section className="mt-10">
          <SectionTitle kicker={t.home.shopKicker} title={t.home.drops} action={<Link to="/app/shops" className="flex items-center gap-1 text-sm font-bold text-plasma hover:underline">{t.home.allShops} <Arrow className="h-4 w-4" /></Link>} />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {items.slice(0, 4).map((i) => <ItemCard key={i.id} item={i} shop={shops?.find((s) => s.id === i.shopId)} />)}
          </div>
        </section>
      )}
    </div>
  );
}
