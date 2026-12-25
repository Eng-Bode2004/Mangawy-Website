import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookText, Building2, ImageUp, Info, Mic, Play, Sparkles, Star, Trophy, UserRound, Zap } from 'lucide-react';
import { shopApi } from '@/api';
import { catalogApi, type AnimeCard, type AnimeDetails, type HomePart } from '@/api/live';
import { mangaApi, type MangaCard } from '@/api/manga';
import { levelFor } from '@/data/ranking';
import { useI18n } from '@/i18n/I18nProvider';
import { useSession } from '@/lib/session';
import { useArena } from '@/lib/arena';
import { useApi } from '@/hooks/useApi';
import { SectionTitle } from '@/components/app/TitleCards';
import { MangaTile, ReadingRow, useReadingHistory } from '@/components/manga/Cards';
import { Cover } from '@/components/ui/Cover';
import { CreatorsRow } from './Creators';
import { RowGhost, TitleRow } from './Titles';
import { useWatchHistory } from './History';
import { useTitlesText } from '@/i18n/titles';
import { useMangaText } from '@/i18n/manga';
import { clock } from '@/i18n/stream';
import { AppBanner } from '@/components/app/AppBanner';
import { ItemCard } from '@/components/app/ShopCards';

const SLIDE_MS = 8000;

/**
 * The big rotating banner. It shows `cards`; without them, the most popular
 * titles that can be watched now. `null`: they are still on their way.
 */
function Spotlight({ cards }: { cards?: AnimeCard[] | null }) {
  const tt = useTitlesText();
  const { lang, num, dir } = useI18n();
  const [slides, setSlides] = useState<AnimeDetails[] | null>(null);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (cards === null) return;
    const ctrl = new AbortController();
    const usual = async () => {
      const r = await catalogApi.search({ sort: 'popular', available: 'true', limit: 5, lang }, ctrl.signal);
      return r.items.length ? r.items : (await catalogApi.search({ sort: 'popular', limit: 5, lang }, ctrl.signal)).items;
    };
    const pick = async () => {
      const details = await Promise.all((cards ?? (await usual())).map((c: AnimeCard) => catalogApi.anime(c.id, lang).catch(() => ({ ...c, synopsis: null, bannerUrl: null, seasons: [] }) as AnimeDetails)));
      if (ctrl.signal.aborted) return;
      setSlides(details);
      setI(0);
    };
    pick().catch(() => !ctrl.signal.aborted && setSlides([]));
    return () => ctrl.abort();
  }, [lang, cards]);

  useEffect(() => {
    if (!slides || slides.length < 2 || paused) return;
    const id = window.setTimeout(() => setI((x) => (x + 1) % slides.length), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [i, slides, paused]);

  if (slides === null) return <div className="h-[460px] animate-pulse rounded-3xl bg-white/[0.05] sm:h-[480px]" />;
  if (!slides.length) return null;
  const a = slides[i]!;
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const picture = a.bannerUrl ?? a.coverUrl;

  return (
    <section
      className="glass-edge relative isolate h-[480px] overflow-hidden rounded-3xl sm:h-[460px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      data-testid="spotlight"
    >
      {/* Picture */}
      {picture ? (
        <img key={a.id} src={picture} alt="" className={`kenburns absolute inset-0 -z-10 h-full w-full object-cover ${a.bannerUrl ? 'opacity-70' : 'scale-125 opacity-50 blur-xl'}`} />
      ) : (
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(80%_120%_at_85%_10%,rgba(255,122,26,.45),transparent_60%),radial-gradient(60%_100%_at_10%_100%,rgba(0,229,255,.25),transparent_60%)]" />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-void via-void/60 to-void/10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-void/95 via-void/50 to-transparent rtl:bg-gradient-to-l" />
      <div className="scanlines pointer-events-none absolute inset-0 -z-10 opacity-40" />

      <div className="flex h-full items-end gap-8 p-5 pb-20 sm:p-9 sm:pb-24">
        <div key={a.id} className="min-w-0 flex-1 animate-rise">
          <p className="hud-label flex items-center gap-2">
            <Zap className="h-3.5 w-3.5 animate-flicker" /> {tt.home.spotlight} · {num(i + 1)}/{num(slides.length)}
          </p>
          <h1 dir="auto" className="mt-3 line-clamp-2 max-w-2xl text-start font-display text-3xl font-black leading-tight drop-shadow-[0_4px_24px_rgba(0,0,0,.6)] sm:text-5xl">{a.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {a.averageScore != null && (
              <span className="inline-flex items-center gap-1 rounded-full border border-plasma/40 bg-plasma/15 px-2.5 py-1 font-bold text-plasma backdrop-blur-md">
                <Star className="h-3.5 w-3.5 fill-current" /> {num(a.averageScore, { maximumFractionDigits: 1 })}
              </span>
            )}
            {[tt.kinds[a.kind] ?? a.format, a.seasonYear, ...a.genres.slice(0, 3).map((g) => g.name)].filter(Boolean).map((x) => (
              <span key={String(x)} className="rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 font-semibold text-ink backdrop-blur-md">{x}</span>
            ))}
            {a.playableEpisodes > 0 && <span className="rounded-full bg-gradient-to-r from-orange to-plasma px-2.5 py-1 font-extrabold text-void">{a.kind === 'movie' ? tt.movieReady : tt.episodesReady(num(a.playableEpisodes))}</span>}
          </div>
          {a.synopsis && <p dir="auto" className="mt-3 line-clamp-2 max-w-xl text-start text-sm text-ink-muted sm:line-clamp-3 sm:text-base">{a.synopsis}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to={`/app/title/${a.id}`} className="btn-primary">
              <Play className="h-4 w-4 fill-current" /> {tt.home.watchNow}
            </Link>
            <Link to={`/app/title/${a.id}`} className="btn-ghost backdrop-blur-md">
              <Info className="h-4 w-4" /> {tt.home.details}
            </Link>
          </div>
        </div>
        {/* Poster */}
        <Link to={`/app/title/${a.id}`} key={`p-${a.id}`} className="holo group relative hidden w-48 shrink-0 animate-rise overflow-hidden rounded-2xl shadow-[0_30px_60px_-20px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.15),0_0_50px_-10px_rgba(255,122,26,.5)] md:block lg:w-52">
          {a.coverUrl ? <img src={a.coverUrl} alt="" className="aspect-[2/3] w-full object-cover transition duration-700 group-hover:scale-105" /> : <Cover title={a.title} accent="#ff7a1a" className="aspect-[2/3] w-full" />}
        </Link>
      </div>

      {/* Slide picker */}
      <div className="absolute inset-x-5 bottom-5 flex items-center gap-2 sm:inset-x-9">
        {slides.map((s, k) => (
          <button key={s.id} type="button" onClick={() => setI(k)} aria-label={s.title} className="group h-8 flex-1 py-3.5">
            <span className="block h-1 overflow-hidden rounded-full bg-white/15">
              {k < i && <span className="block h-full bg-white/60" />}
              {k === i && <span key={`${i}-${paused}`} className="block h-full origin-left bg-gradient-to-r from-orange to-cyan rtl:origin-right" style={{ animation: paused ? 'none' : `bar-fill ${SLIDE_MS}ms linear both`, transform: paused ? 'scaleX(1)' : undefined }} />}
            </span>
          </button>
        ))}
        <button type="button" onClick={() => setI((x) => (x + 1) % slides.length)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 bg-void/40 text-ink backdrop-blur-md transition hover:border-orange/60 hover:text-orange" aria-label={tt.next}>
          <Arrow className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

/** Greeting, level and weekly challenges, as a slim glass bar. */
function PlayerBar() {
  const { t, num } = useI18n();
  const { account } = useSession();
  const { me } = useArena();
  const xp = me?.xp ?? 0;
  const lv = levelFor(xp);
  const hour = new Date().getHours();
  const hello = hour < 12 ? t.home.morning : hour < 18 ? t.home.afternoon : t.home.evening;
  const quests = me?.weekly.items ?? [];
  return (
    <section className="panel mt-5 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
      <div className="min-w-0 flex-1">
        <p className="hud-label">{t.home.kicker}</p>
        <p className="mt-1 truncate font-display text-xl font-black sm:text-2xl">{t.home.greet(hello, account?.name.split(' ')[0] ?? '')}</p>
      </div>
      <Link to="/app/arena" className="flex flex-1 items-center gap-3 sm:max-w-sm">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-orange/30 bg-gradient-to-br from-orange/25 to-magenta/10 text-2xl shadow-[0_0_24px_-6px_rgba(255,122,26,.7)]">{lv.level.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between text-sm">
            <span className="font-extrabold">{t.ranks[lv.level.tier]} · {t.app.level} {num(lv.number)}</span>
            <span dir="ltr" className="font-hud text-xs text-ink-dim">{num(xp)} XP</span>
          </span>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-gradient-to-r from-plasma via-orange to-magenta shadow-[0_0_12px_rgba(255,122,26,.8)]" style={{ width: `${lv.progress * 100}%` }} />
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted"><Trophy className="h-3.5 w-3.5 text-plasma" /> {me ? t.home.challenges(num(quests.filter((q) => q.value >= q.target).length), num(quests.length)) : '…'}</span>
        </span>
      </Link>
    </section>
  );
}

/** Unfinished episodes, embedded ones included. */
function ContinueRail() {
  const tt = useTitlesText();
  const { num } = useI18n();
  const items = useWatchHistory()?.filter((h) => !h.completed).slice(0, 12);
  if (!items?.length) return null;
  return (
    <section className="mt-12" data-testid="continue-watching">
      <p className="hud-label">{tt.home.continueKicker}</p>
      <h2 className="mt-1 font-display text-2xl font-black">{tt.home.continue}</h2>
      <div className="neon-rule mb-4" />
      <div className="rail">
        {items.map((h) => {
          const left = h.durationSeconds > h.positionSeconds ? Math.ceil((h.durationSeconds - h.positionSeconds) / 60) : 0;
          return (
            <Link key={h.episodeId} to={`/app/title/${h.animeId}/${h.episodeId}`} className="panel group flex w-72 shrink-0 gap-3 overflow-hidden p-2.5 transition duration-300 hover:-translate-y-1 hover:border-orange/50 sm:w-80">
              <div className="holo relative h-24 w-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10">
                {h.coverUrl ? <img src={h.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" /> : <Cover title={h.animeTitle} accent="#ff7a1a" className="h-full w-full text-[10px]" />}
                <span className="absolute inset-0 grid place-items-center bg-void/40 opacity-0 transition group-hover:opacity-100">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-orange text-void shadow-neon"><Play className="h-4 w-4 fill-current" /></span>
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center">
                <p dir="auto" className="truncate text-start font-extrabold">{h.animeTitle}</p>
                <p className="truncate text-xs text-ink-muted">{tt.home.episodeOf(num(h.episodeNumber))}{h.episodeTitle ? ` — ${h.episodeTitle}` : ''}</p>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-plasma to-orange shadow-[0_0_10px_rgba(255,122,26,.8)]" style={{ width: `${Math.max(h.completionPercentage, 4)}%` }} />
                </div>
                <p className="mt-1 font-hud text-[11px] text-ink-dim">{left ? tt.home.left(num(left)) : clock(h.positionSeconds)}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Chapters I stopped in the middle of. */
function ContinueReading() {
  const t = useMangaText();
  const items = useReadingHistory()?.filter((r) => r.chapter && r.page < r.chapter.pageCount).slice(0, 8);
  if (!items?.length) return null;
  return (
    <section className="mt-10" data-testid="continue-reading">
      <h2 className="font-display text-2xl font-black">{t.continueReading}</h2>
      <div className="neon-rule mb-4" />
      <div className="rail">{items.map((r) => <div key={r.manga.id} className="w-72 shrink-0 sm:w-80"><ReadingRow item={r} /></div>)}</div>
    </section>
  );
}

/** The manga with the latest chapters; nothing while the library is empty. */
function MangaRow({ seeAll }: { seeAll: string }) {
  const { t, lang } = useI18n();
  const mt = useMangaText();
  const [items, setItems] = useState<MangaCard[] | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    mangaApi.list({ sort: 'latest', limit: 14, lang }, ctrl.signal).then((r) => setItems(r.items), () => setItems([]));
    return () => ctrl.abort();
  }, [lang]);
  if (items && !items.length) return null;
  return (
    <section className="mt-12" data-testid="row-manga">
      <SectionTitle kicker={t.home.mangaKicker} title={mt.latestRow} action={<Link to="/app/manga" className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-sm font-bold text-plasma backdrop-blur-md transition hover:border-orange/50 hover:bg-orange/10">{seeAll}</Link>} />
      {items ? <div className="rail">{items.map((m) => <div key={m.id} className="w-36 shrink-0 sm:w-44"><MangaTile manga={m} /></div>)}</div> : <RowGhost />}
    </section>
  );
}

/** Shortcuts into advanced discovery. */
function FindBy() {
  const tt = useTitlesText();
  const d = tt.discover;
  const modes = [
    { id: 'character', icon: UserRound, tone: 'from-orange/30 to-magenta/10 text-orange' },
    { id: 'voiceActor', icon: Mic, tone: 'from-cyan/30 to-indigo-500/10 text-cyan' },
    { id: 'visual', icon: ImageUp, tone: 'from-magenta/30 to-orange/10 text-magenta' },
    { id: 'story', icon: BookText, tone: 'from-mint/25 to-cyan/10 text-mint' },
    { id: 'studio', icon: Building2, tone: 'from-plasma/30 to-orange/10 text-plasma' },
  ] as const;
  return (
    <section className="mt-12">
      <p className="hud-label">{tt.home.findKicker}</p>
      <h2 className="mt-1 font-display text-2xl font-black">{tt.home.findBy}</h2>
      <div className="neon-rule mb-4" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {modes.map(({ id, icon: Icon, tone }) => (
          <Link key={id} to={`/app/discover?by=${id}`} className="panel holo group overflow-hidden p-4 transition duration-300 hover:-translate-y-1 hover:border-white/25">
            <span className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${tone} transition duration-300 group-hover:scale-110`}>
              <Icon className="h-5 w-5" />
            </span>
            <p className="mt-3 font-extrabold">{d.modes[id]}</p>
            <p className="text-xs text-ink-dim">{d.hints[id]}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

const GENRE_TONES = ['#FF7A1A', '#00E5FF', '#FF2E88', '#3DFF9A', '#FFB347', '#8B5CF6', '#38BDF8', '#F43F5E'];

function GenreExplorer() {
  const tt = useTitlesText();
  const { lang } = useI18n();
  const [genres, setGenres] = useState<{ name: string; slug: string }[]>([]);
  useEffect(() => {
    catalogApi.genres(lang).then((r) => setGenres(r.items), () => setGenres([]));
  }, [lang]);
  if (!genres.length) return null;
  return (
    <section className="mt-12">
      <p className="hud-label">{tt.home.genresKicker}</p>
      <h2 className="mt-1 font-display text-2xl font-black">{tt.home.genres}</h2>
      <div className="neon-rule mb-4" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {genres.slice(0, 12).map((g, k) => {
          const c = GENRE_TONES[k % GENRE_TONES.length]!;
          return (
            <Link
              key={g.slug}
              to={`/app/series?genre=${encodeURIComponent(g.slug)}`}
              className="panel group relative overflow-hidden px-4 py-5 transition duration-300 hover:-translate-y-1"
              style={{ boxShadow: `inset 0 1px 0 rgba(255,255,255,.08), 0 18px 40px -26px ${c}` }}
            >
              <span className="pointer-events-none absolute -end-6 -top-6 h-20 w-20 rounded-full opacity-40 blur-2xl transition duration-500 group-hover:opacity-80" style={{ background: c }} />
              <span className="relative block truncate font-extrabold">{g.name}</span>
              <span className="relative mt-2 block h-0.5 w-8 rounded-full transition-all duration-500 group-hover:w-14" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** The page as it is before anyone arranges it; each part looks its own titles up. */
const USUAL: HomePart[] = [{ key: 'spotlight' }, { key: 'ready' }, { key: 'creators' }, { key: 'series' }, { key: 'discover' }, { key: 'movies' }, { key: 'top' }, { key: 'genres' }, { key: 'manga' }, { key: 'shops' }];

/** The parts admins show here, in their order; null while loading. */
function useHomeParts(): HomePart[] | null {
  const { lang } = useI18n();
  const [parts, setParts] = useState<HomePart[] | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    catalogApi.home(lang, ctrl.signal).then((r) => setParts(r.sections), () => !ctrl.signal.aborted && setParts(USUAL));
    return () => ctrl.abort();
  }, [lang]);
  return parts;
}

export default function Home() {
  const { t, dir } = useI18n();
  const tt = useTitlesText();
  const { data: items } = useApi(() => shopApi.items(), []);
  const { data: shops } = useApi(() => shopApi.shops(), []);
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const parts = useHomeParts();
  const spotlight = parts?.find((p) => p.key === 'spotlight');
  const seeAll = t.common.seeAll;

  const part = ({ key, items: cards }: HomePart) => {
    switch (key) {
      case 'ready':
        return <TitleRow cards={cards} available kicker={tt.home.readyKicker} title={tt.home.ready} seeAll={seeAll} to="/app/series?available=1" />;
      case 'creators':
        return <CreatorsRow seeAll={seeAll} />;
      case 'series':
        return <TitleRow cards={cards} kind="series" kicker={tt.series.kicker} title={t.home.popularAnime} seeAll={seeAll} />;
      case 'discover':
        return <FindBy />;
      case 'movies':
        return <TitleRow cards={cards} kind="movie" kicker={tt.movies.kicker} title={tt.movies.title} seeAll={seeAll} />;
      case 'top':
        return <TitleRow cards={cards} kind="series" sort="score" kicker={tt.home.topKicker} title={tt.home.topRated} seeAll={seeAll} to="/app/series?sort=score" />;
      case 'genres':
        return <GenreExplorer />;
      case 'manga':
        return <MangaRow seeAll={seeAll} />;
      case 'shops':
        return drops;
      default:
        return null; // The banner has its own place; a part this version does not know is left out.
    }
  };

  const drops = !!items?.length && (
    <section className="mt-12">
      <SectionTitle kicker={t.home.shopKicker} title={t.home.drops} action={<Link to="/app/shops" className="flex items-center gap-1 text-sm font-bold text-plasma hover:underline">{t.home.allShops} <Arrow className="h-4 w-4" /></Link>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.slice(0, 4).map((i) => <ItemCard key={i.id} item={i} shop={shops?.find((s) => s.id === i.shopId)} />)}
      </div>
    </section>
  );

  return (
    <div>
      {(!parts || spotlight) && <Spotlight cards={parts ? spotlight?.items : null} />}
      <PlayerBar />
      <AppBanner />
      <ContinueRail />
      <ContinueReading />
      {parts ? parts.map((p) => <Fragment key={p.key}>{part(p)}</Fragment>) : <div className="mt-12"><RowGhost /></div>}

      <p className="mt-12 flex items-center justify-center gap-2 font-hud text-[11px] uppercase tracking-[0.3em] text-ink-dim">
        <Sparkles className="h-3.5 w-3.5 text-orange" /> Mangawy
      </p>
    </div>
  );
}
