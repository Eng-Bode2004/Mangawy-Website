// The manga library, and one manga with its chapters.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, ArrowLeft, ArrowRight, BookOpen, Check, Play, Search } from 'lucide-react';
import { shopApi } from '@/api';
import { catalogApi, LiveError } from '@/api/live';
import { mangaApi, type MangaCard, type MangaDetails, type MangaSort, type MyReading } from '@/api/manga';
import { useApi } from '@/hooks/useApi';
import { useLive } from '@/hooks/useLive';
import { useI18n } from '@/i18n/I18nProvider';
import { useMangaText } from '@/i18n/manga';
import { useTitlesText } from '@/i18n/titles';
import { ItemCard } from '@/components/app/ShopCards';
import { SectionTitle } from '@/components/app/TitleCards';
import { MangaCover, MangaTile, ReadingRow, useReadingHistory } from '@/components/manga/Cards';
import { Alert, Empty, PageLoader } from '@/components/ui/Feedback';

const PER_PAGE = 30;
const CHAPTERS_SHOWN = 60;

export function MangaList() {
  const { t: app, lang, num } = useI18n();
  const t = useMangaText();
  const tt = useTitlesText();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const genre = params.get('genre') ?? '';
  const sort = (params.get('sort') ?? 'latest') as MangaSort;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [text, setText] = useState(q);
  const [genres, setGenres] = useState<{ key: string; name: string }[]>([]);
  const [data, setData] = useState<{ items: MangaCard[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reading = useReadingHistory();
  const plain = !q && !genre && page === 1;

  const set = (patch: Record<string, string | null>) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (!('page' in patch)) next.delete('page');
        for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
        return next;
      },
      { replace: true },
    );

  useEffect(() => {
    if (text.trim() === q) return;
    const id = window.setTimeout(() => set({ q: text.trim() || null }), 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useEffect(() => {
    mangaApi.genres(lang).then((r) => setGenres(r.items), () => setGenres([]));
  }, [lang]);
  useEffect(() => {
    const ctrl = new AbortController();
    setData(null);
    setError(null);
    mangaApi.list({ q, genre, sort, page, limit: PER_PAGE, lang }, ctrl.signal).then(setData, (e: Error) => e.name !== 'AbortError' && setError(e.message));
    return () => ctrl.abort();
  }, [q, genre, sort, page, lang]);

  const pages = Math.ceil((data?.total ?? 0) / PER_PAGE);
  const unfinished = reading?.filter((r) => r.chapter && r.page < r.chapter.pageCount).slice(0, 2) ?? [];

  return (
    <div>
      <p className="hud-label">{app.manga.kicker}</p>
      <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{app.manga.title}</h1>
      <label className="relative mt-6 block">
        <Search className="pointer-events-none absolute start-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-ink-dim" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t.search} className="field ps-11" aria-label={t.search} />
      </label>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap">
        <button type="button" onClick={() => set({ genre: null })} className={`chip shrink-0 ${!genre ? 'chip-on' : ''}`}>{app.common.all}</button>
        {genres.map((g) => <button key={g.key} type="button" onClick={() => set({ genre: genre === g.key ? null : g.key })} className={`chip shrink-0 ${genre === g.key ? 'chip-on' : ''}`}>{g.name}</button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(Object.keys(t.sorts) as MangaSort[]).map((s) => <button key={s} type="button" onClick={() => set({ sort: s === 'latest' ? null : s })} className={`chip ${sort === s ? 'chip-on' : ''}`}>{t.sorts[s]}</button>)}
        {!!data?.total && <span className="ms-auto text-sm text-ink-muted">{t.count(num(data.total))}</span>}
      </div>

      {plain && unfinished.length > 0 && (
        <section className="mt-8">
          <p className="hud-label">{t.continueReading}</p>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">{unfinished.map((r) => <ReadingRow key={r.manga.id} item={r} />)}</div>
        </section>
      )}

      <div className="mt-8">
        {error ? (
          <Alert>{error}</Alert>
        ) : !data ? (
          <PageLoader />
        ) : !data.items.length ? (
          <Empty icon={<BookOpen />} title={plain ? t.emptyTitle : t.none} copy={plain ? t.emptyCopy : undefined} />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{data.items.map((m) => <MangaTile key={m.id} manga={m} />)}</div>
        )}
        {pages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button type="button" className="btn-ghost" disabled={page <= 1} onClick={() => { set({ page: String(page - 1) }); window.scrollTo(0, 0); }}>{tt.prev}</button>
            <span className="text-sm text-ink-muted">{tt.page(num(page), num(pages))}</span>
            <button type="button" className="btn-ghost" disabled={page >= pages} onClick={() => { set({ page: String(page + 1) }); window.scrollTo(0, 0); }}>{tt.next}</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The anime of the same name, when Mangawy has it. */
function useAnimeOf(title: string | undefined, lang: string) {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(null);
    if (!title) return;
    const ctrl = new AbortController();
    const same = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    catalogApi.search({ q: title, limit: 5, lang }, ctrl.signal).then((r) => setId(r.items.find((a) => same(a.title).startsWith(same(title)))?.id ?? null), () => undefined);
    return () => ctrl.abort();
  }, [title, lang]);
  return id;
}

export function MangaDetail() {
  const { id = '' } = useParams();
  const { t: app, lang, num, dir } = useI18n();
  const t = useMangaText();
  const state = useLive();
  const [manga, setManga] = useState<MangaDetails | null>(null);
  const [mine, setMine] = useState<MyReading | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [newestFirst, setNewestFirst] = useState(false);
  const [shown, setShown] = useState(CHAPTERS_SHOWN);
  const { data: items } = useApi(() => shopApi.items({ mangaId: id }), [id]);
  const latin = manga && lang === 'ar' ? (manga.otherTitle ?? manga.title) : manga?.title;
  const anime = useAnimeOf(latin, lang);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    mangaApi.get(id, lang, ctrl.signal).then(setManga, (e: Error) => e.name !== 'AbortError' && setError(e));
    return () => ctrl.abort();
  }, [id, lang]);
  useEffect(() => {
    if (state.startsWith('in:')) mangaApi.mine(id).then(setMine, () => setMine(null));
  }, [id, state]);

  const chapters = useMemo(() => (newestFirst ? [...(manga?.chapters ?? [])].reverse() : (manga?.chapters ?? [])), [manga, newestFirst]);
  if (error) {
    const gone = error instanceof LiveError && [400, 404].includes(error.status);
    return <Empty icon={<BookOpen />} title={gone ? app.common.notFound : (error as Error).message} action={<Link to="/app/manga" className="btn-ghost">{app.common.back}</Link>} />;
  }
  if (!manga) return <PageLoader />;

  const done = new Set(mine?.finishedChapterIds);
  const at = manga.chapters.findIndex((c) => c.id === mine?.chapterId);
  // The chapter I stopped in; once it is finished, the one after it.
  const stopped = manga.chapters[at];
  const target = (stopped && done.has(stopped.id) ? manga.chapters[at + 1] : stopped) ?? manga.chapters[0];
  const allRead = manga.chapters.length > 0 && manga.chapters.every((c) => done.has(c.id));
  const waiting = manga.chapterCount - manga.readyChapters;
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div>
      <section className="glass-edge relative isolate overflow-hidden rounded-3xl p-5 sm:p-8">
        {manga.coverUrl && <img src={manga.coverUrl} alt="" className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-30 blur-2xl" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-void via-void/70 to-void/30" />
        <div className="grid grid-cols-1 gap-7 md:grid-cols-[240px_1fr]">
          <div className="mx-auto w-48 [perspective:1100px] md:w-full">
            <div className="holo relative overflow-hidden rounded-2xl shadow-[0_30px_60px_-20px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.15),0_0_50px_-10px_rgba(0,229,255,.5)] transition duration-700 [transform:rotateY(-10deg)] hover:[transform:none] rtl:[transform:rotateY(10deg)] rtl:hover:[transform:none]">
              <MangaCover manga={manga} className="aspect-[3/4] w-full text-2xl" />
            </div>
          </div>
          <div className="min-w-0 text-center md:text-start">
            <div className="flex flex-wrap justify-center gap-2 text-xs md:justify-start">
              <span className="rounded-full border border-cyan/40 bg-cyan/10 px-2.5 py-1 font-bold text-cyan">{t.status[manga.status]}</span>
              {manga.genres.map((g) => <Link key={g.key} to={`/app/manga?genre=${g.key}`} className="rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 font-semibold backdrop-blur-md transition hover:border-cyan/50">{g.name}</Link>)}
            </div>
            <h1 className="mt-3 font-display text-3xl font-black leading-tight sm:text-5xl md:text-start">{manga.title}</h1>
            {manga.otherTitle && <p className="mt-1 text-ink-muted">{manga.otherTitle}</p>}
            <p className="mt-2 text-sm text-ink-muted">{manga.author && <>{t.by} <bdi>{manga.author}</bdi></>}{manga.author && manga.year ? ' · ' : ''}{manga.year}</p>
            {manga.synopsis && <p dir="auto" className="mt-4 max-w-2xl whitespace-pre-line leading-relaxed md:text-start">{manga.synopsis}</p>}
            <div className="mt-6 flex flex-wrap justify-center gap-7 text-sm md:justify-start">
              <div><p className="label">{app.manga.chapters}</p><p className="text-xl font-extrabold">{num(manga.chapterCount)}</p></div>
              <div><p className="label">{t.youRead}</p><p dir="ltr" className="text-center text-xl font-extrabold">{num(manga.chapters.filter((c) => done.has(c.id)).length)} / {num(manga.readyChapters)}</p></div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              {target ? (
                <Link to={`/app/manga/${manga.id}/read/${(allRead ? manga.chapters[0]! : target).id}`} className="btn-primary" data-testid="read-now">
                  <BookOpen className="h-4 w-4" /> {allRead ? t.again : stopped ? t.carryOn(num(target.number)) : t.start}
                </Link>
              ) : (
                <span className="chip">{t.soon}</span>
              )}
              {anime && <Link to={`/app/title/${anime}`} className="btn-ghost"><Play className="h-4 w-4 fill-current" /> {t.watchAnime}</Link>}
            </div>
            <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-dim md:justify-start"><Arrow className={`h-3.5 w-3.5 ${(manga.direction === 'RTL') === (dir === 'rtl') ? '' : 'rotate-180'}`} /> {manga.direction === 'RTL' ? t.rtl : t.ltr}</p>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle
          title={app.manga.chapters}
          action={manga.chapters.length > 1 ? <button type="button" className="chip" onClick={() => setNewestFirst(!newestFirst)}><ArrowDownUp className="h-3.5 w-3.5" /> {newestFirst ? t.newestFirst : t.oldestFirst}</button> : undefined}
        />
        {chapters.length ? (
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {chapters.slice(0, shown).map((c) => {
              const read = done.has(c.id);
              const here = !read && c.id === mine?.chapterId;
              return (
                <li key={c.id}>
                  <Link to={`/app/manga/${manga.id}/read/${c.id}`} data-testid="chapter" className={`panel group flex items-center gap-3 overflow-hidden p-3 transition hover:-translate-y-0.5 hover:border-cyan/50 ${here ? 'border-cyan/50' : ''}`}>
                    <span className={`grid h-12 min-w-12 place-items-center rounded-xl px-2 font-display text-lg font-black ${read ? 'bg-mint/15 text-mint' : 'bg-gradient-to-br from-cyan/25 to-indigo-500/10 text-cyan'}`}>{num(c.number)}</span>
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block truncate text-start font-bold transition group-hover:text-cyan">{c.title ?? t.chapter(num(c.number))}</span>
                      <span className="block text-xs text-ink-dim">{here && mine?.page ? t.onPage(num(mine.page), num(c.pageCount)) : t.pages(num(c.pageCount))}</span>
                    </span>
                    {read ? <span className="flex items-center gap-1 text-xs font-bold text-mint"><Check className="h-4 w-4" /> {t.read}</span> : c.isNew && <span className="rounded-md bg-gradient-to-r from-magenta to-orange px-1.5 py-0.5 text-[11px] font-extrabold text-void">{t.isNew}</span>}
                    {here && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10"><span className="block h-full bg-cyan" style={{ width: `${((mine?.page ?? 1) / c.pageCount) * 100}%` }} /></span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon={<BookOpen />} title={t.soon} />
        )}
        {chapters.length > shown && <button type="button" className="btn-ghost mx-auto mt-6 flex" onClick={() => setShown(shown + CHAPTERS_SHOWN)}>{t.showMore}</button>}
        {waiting > 0 && chapters.length > 0 && <p className="mt-4 text-center text-sm text-ink-dim">{t.waiting(num(waiting))}</p>}
      </section>

      {!!items?.length && (
        <section className="mt-12">
          <SectionTitle kicker={app.shop.kicker} title={app.shop.forThis(manga.title)} />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((i) => <ItemCard key={i.id} item={i} />)}</div>
        </section>
      )}
    </div>
  );
}
