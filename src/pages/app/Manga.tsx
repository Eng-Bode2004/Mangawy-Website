import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { shopApi } from '@/api';
import { ANIME, GENRES, MANGA, mangaById, textOf, type Genre } from '@/data/catalog';
import { useI18n } from '@/i18n/I18nProvider';
import { useProgress } from '@/lib/progress';
import { useApi } from '@/hooks/useApi';
import { MangaCard, SectionTitle } from '@/components/app/TitleCards';
import { ItemCard } from '@/components/app/ShopCards';
import { Cover } from '@/components/ui/Cover';
import { Empty } from '@/components/ui/Feedback';
import { Stars } from '@/components/ui/Stars';

export function MangaList() {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<Genre | null>(null);
  const list = MANGA.filter((m) => (!genre || m.genres.includes(genre)) && (!query || `${m.title} ${m.author}`.toLowerCase().includes(query.toLowerCase())));
  return (
    <div>
      <p className="hud-label">{t.manga.kicker}</p>
      <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{t.manga.title}</h1>
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.manga.search} className="field ps-11" aria-label={t.manga.search} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setGenre(null)} className={`chip ${!genre ? 'chip-on' : ''}`}>{t.common.all}</button>
        {GENRES.map((g) => (
          <button key={g} type="button" onClick={() => setGenre(g)} className={`chip ${genre === g ? 'chip-on' : ''}`}>{t.genres[g]}</button>
        ))}
      </div>
      {list.length ? (
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((m) => <MangaCard key={m.id} manga={m} />)}
        </div>
      ) : (
        <div className="mt-8"><Empty icon={<BookOpen />} title={t.common.noResults} /></div>
      )}
    </div>
  );
}

export function MangaDetail() {
  const { id = '' } = useParams();
  const { t, lang, num, dir } = useI18n();
  const { progress, version } = useProgress();
  void version;
  const manga = mangaById(id);
  const { data: items } = useApi(() => shopApi.items({ mangaId: id }), [id]);
  const [page, setPage] = useState(0);
  if (!manga) return <Empty title={t.common.notFound} action={<Link to="/app/manga" className="btn-ghost">{t.common.back}</Link>} />;
  const anime = ANIME.find((a) => a.title.toLowerCase().startsWith(manga.title.toLowerCase().split(':')[0]));
  const read = progress.readingHistory()[manga.id] ?? [];
  const nextChapter = Math.min(manga.chapters, (read.at(-1) ?? 0) + 1);
  const perPage = 50;
  const pages = Math.ceil(manga.chapters / perPage);
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div>
      <section className="grid grid-cols-1 gap-8 md:grid-cols-[260px_1fr]">
        <Cover title={manga.title} accent={manga.accent} image={manga.cover} figure={manga.figure} focus={manga.coverAlignment} className="mx-auto aspect-[3/4] w-56 rounded-3xl border border-white/10 text-2xl shadow-neon md:w-full" />
        <div>
          <p className="hud-label">{manga.genres.map((g) => t.genres[g]).join(' · ')}</p>
          <h1 className="mt-2 font-display text-3xl font-black sm:text-5xl">{manga.title}</h1>
          <p className="mt-2 text-ink-muted">{manga.author} · {manga.year} · {manga.ongoing ? t.manga.ongoing : t.manga.completed}</p>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed">{textOf(manga.synopsis, lang)}</p>
          <div className="mt-6 flex flex-wrap gap-6 text-sm">
            <div><p className="label">{t.manga.chapters}</p><p className="text-xl font-extrabold">{num(manga.chapters)}</p></div>
            <div><p className="label">{t.manga.rating}</p><p className="text-xl font-extrabold">⭐ {num(manga.rating)}</p></div>
            <div><p className="label">{t.manga.yourProgress}</p><p className="text-xl font-extrabold">{num(read.length)} / {num(manga.chapters)}</p></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link to={`/app/manga/${manga.id}/read/${nextChapter}`} className="btn-primary">
              <BookOpen className="h-4 w-4" /> {read.length ? t.manga.continueCh(num(nextChapter)) : t.manga.start}
            </Link>
            {anime && <Link to={`/app/${anime.kind === 'movie' ? 'movies' : 'series'}?q=${encodeURIComponent(anime.title)}`} className="btn-ghost">{t.manga.watchAnime} <Arrow className="h-4 w-4" /></Link>}
          </div>
          <div className="mt-6">
            <p className="label">{t.app.yourRating}</p>
            <Stars value={progress.rating(manga.id)} onChange={(v) => progress.rate(manga.id, v)} label={t.app.yourRating} />
          </div>
        </div>
      </section>

      <section className="mt-12">
        <SectionTitle title={t.manga.chapters} action={pages > 1 ? (
          <div className="flex items-center gap-2">
            <button type="button" className="btn-ghost px-3 py-2" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label={t.common.previous}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <span className="font-hud text-sm text-ink-muted">{num(page * perPage + 1)}–{num(Math.min(manga.chapters, (page + 1) * perPage))}</span>
            <button type="button" className="btn-ghost px-3 py-2" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label={t.common.next}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
        ) : undefined} />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-10">
          {Array.from({ length: Math.min(perPage, manga.chapters - page * perPage) }, (_, i) => page * perPage + i + 1).map((ch) => {
            const done = progress.chapterRead(manga.id, ch);
            return (
              <Link key={ch} to={`/app/manga/${manga.id}/read/${ch}`} className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-sm font-bold transition ${done ? 'border-mint/40 bg-mint/10 text-mint' : 'border-edge hover:border-orange/50'}`}>
                {done && <Check className="h-3.5 w-3.5" />}{num(ch)}
              </Link>
            );
          })}
        </div>
      </section>

      {!!items?.length && (
        <section className="mt-12">
          <SectionTitle kicker={t.shop.kicker} title={t.shop.forThis(manga.title)} />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((i) => <ItemCard key={i.id} item={i} />)}</div>
        </section>
      )}
    </div>
  );
}

const PAGES_PER_CHAPTER = 8;

/** Simulated reader: generated panels until the backend serves real pages. */
export function MangaReader() {
  const { id = '', ch = '1' } = useParams();
  const chapter = Number(ch);
  const { t, num } = useI18n();
  const navigate = useNavigate();
  const { progress } = useProgress();
  const manga = mangaById(id);
  const [page, setPage] = useState(0);
  const last = page === PAGES_PER_CHAPTER - 1;

  useEffect(() => setPage(0), [id, chapter]);
  useEffect(() => {
    if (manga && last) progress.markChapterRead(manga.id, chapter);
  }, [last, manga, chapter, progress]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const rtl = document.documentElement.dir === 'rtl';
      if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) setPage((p) => Math.min(PAGES_PER_CHAPTER - 1, p + 1));
      if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) setPage((p) => Math.max(0, p - 1));
      if (e.key === 'Escape') navigate(`/app/manga/${id}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, navigate]);

  const panels = useMemo(() => Array.from({ length: 5 }, (_, i) => ((chapter * 31 + page * 7 + i * 13) % 5) + 1), [chapter, page]);
  if (!manga) return <Empty title={t.common.notFound} />;

  return (
    <div className="flex min-h-screen flex-col bg-void">
      <header className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
        <Link to={`/app/manga/${manga.id}`} className="grid h-10 w-10 place-items-center rounded-xl border border-edge" aria-label={t.common.close}><X className="h-4 w-4" /></Link>
        <div className="min-w-0 text-center">
          <p className="truncate font-extrabold">{manga.title}</p>
          <p className="font-hud text-xs text-ink-muted">{t.manga.chapterN(num(chapter))} · {num(page + 1)}/{num(PAGES_PER_CHAPTER)}</p>
        </div>
        <span className="w-10" />
      </header>
      <div className="flex flex-1 items-center justify-center p-4">
        <button type="button" className="hidden h-14 w-14 place-items-center rounded-full border border-edge sm:grid" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} aria-label={t.common.previous}>
          <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <div className="mx-4 grid aspect-[3/4] w-full max-w-md grid-cols-2 grid-rows-3 gap-2 rounded-lg bg-[#f4efe6] p-3 shadow-panel" onClick={() => setPage(Math.min(PAGES_PER_CHAPTER - 1, page + 1))}>
          {panels.map((n, i) => (
            <div key={i} className={`relative overflow-hidden rounded border-2 border-black ${i === 0 ? 'col-span-2' : ''} ${i === 3 ? 'row-span-1' : ''}`} style={{ background: `linear-gradient(${n * 40}deg, ${manga.accent}33, #f4efe6 70%)` }}>
              <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '6px 6px' }} />
              {i === 0 && <span className="absolute start-2 top-2 rounded-full border-2 border-black bg-white px-3 py-1 text-xs font-extrabold text-black">{t.manga.panelText}</span>}
            </div>
          ))}
        </div>
        <button type="button" className="hidden h-14 w-14 place-items-center rounded-full border border-edge sm:grid" onClick={() => setPage(Math.min(PAGES_PER_CHAPTER - 1, page + 1))} disabled={last} aria-label={t.common.next}>
          <ChevronRight className="h-5 w-5 rtl:rotate-180" />
        </button>
      </div>
      <footer className="border-t border-white/[0.06] px-4 py-4">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <input type="range" min={0} max={PAGES_PER_CHAPTER - 1} value={page} onChange={(e) => setPage(Number(e.target.value))} className="flex-1 accent-orange" aria-label={t.manga.page} />
          {last && chapter < manga.chapters && (
            <Link to={`/app/manga/${manga.id}/read/${chapter + 1}`} className="btn-primary px-4 py-2 text-xs">{t.manga.nextChapter}</Link>
          )}
        </div>
        {last && <p className="mt-2 text-center text-sm font-bold text-mint">{t.manga.chapterDone}</p>}
      </footer>
    </div>
  );
}
