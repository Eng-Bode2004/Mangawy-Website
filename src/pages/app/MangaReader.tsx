// Reads a chapter: a book whose pages turn, or one long page to scroll.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, ChevronLeft, ChevronRight, GalleryHorizontal, Maximize, Minimize, PartyPopper, RotateCcw, SlidersHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react';
import { LiveError } from '@/api/live';
import { mangaApi, type ChapterPages } from '@/api/manga';
import { useLive } from '@/hooks/useLive';
import { useI18n } from '@/i18n/I18nProvider';
import { useMangaText } from '@/i18n/manga';
import { isWebtoon, openingOf, openings } from '@/lib/book';
import { Book, type BookHandle } from '@/components/manga/Book';
import { PageScroll } from '@/components/manga/PageScroll';
import { Empty, PageLoader } from '@/components/ui/Feedback';

interface Settings {
  layout: 'auto' | 'book' | 'scroll';
  show: 'auto' | 'one' | 'two';
  light: 'normal' | 'warm' | 'night';
}
const KEY = 'mangawy_reader';
const usual: Settings = { layout: 'auto', show: 'auto', light: 'normal' };
const stored = (): Settings => {
  try {
    return { ...usual, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return usual;
  }
};

/** Sends the page I am on a moment after I stop turning, and at once when I leave. */
function useSavePage(chapterId: string, page: number) {
  const pending = useRef<{ chapterId: string; page: number } | null>(null);
  const send = useCallback(() => {
    const p = pending.current;
    pending.current = null;
    if (p) mangaApi.savePage(p.chapterId, p.page).catch(() => undefined);
  }, []);
  useEffect(() => {
    pending.current = { chapterId, page };
    const id = window.setTimeout(send, 900);
    return () => window.clearTimeout(id);
  }, [chapterId, page, send]);
  useEffect(() => {
    const hidden = () => document.visibilityState === 'hidden' && send();
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      send();
    };
  }, [send]);
}

function useScreen() {
  const [size, setSize] = useState(() => ({ w: innerWidth, h: innerHeight }));
  useEffect(() => {
    const measure = () => setSize({ w: innerWidth, h: innerHeight });
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  }, []);
  return size;
}

const round = 'grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-ink backdrop-blur-md transition hover:border-cyan/60 hover:text-cyan disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:text-ink';

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex gap-1 rounded-xl border border-white/10 bg-void/50 p-1">
        {(Object.keys(options) as T[]).map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)} className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-bold transition ${value === o ? 'bg-gradient-to-br from-cyan to-cyan-200 text-void' : 'text-ink-muted hover:text-ink'}`}>{options[o]}</button>
        ))}
      </div>
    </div>
  );
}

function Reader({ data }: { data: ChapterPages }) {
  const { num } = useI18n();
  const t = useMangaText();
  const r = t.reader;
  const navigate = useNavigate();
  const screen = useScreen();
  const root = useRef<HTMLDivElement>(null);
  const book = useRef<BookHandle>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState(stored);
  const [page, setPage] = useState(data.resumePage - 1);
  const [bars, setBars] = useState(true);
  const [panel, setPanel] = useState<'settings' | 'pages' | null>(null);
  const [ended, setEnded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(1);
  const [full, setFull] = useState(false);
  const { pages } = data;
  const rtl = data.manga.direction === 'RTL';
  const scroll = settings.layout === 'scroll' || (settings.layout === 'auto' && isWebtoon(pages));
  const roomy = screen.w >= 820;
  const two = settings.show === 'two' || (settings.show === 'auto' && roomy && screen.w > screen.h * 1.12);
  const spreads = useMemo(() => openings(pages, two, rtl), [pages, two, rtl]);
  const on = scroll ? [page] : (spreads[openingOf(spreads, page)]?.pages ?? [page]);
  useSavePage(data.id, on.at(-1)! + 1);

  const change = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings((s) => ({ ...s, [k]: v }));
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private window: it lasts until the page closes.
    }
  }, [settings]);
  const go = useCallback((id: string | undefined) => id && navigate(`/app/manga/${data.manga.id}/read/${id}`, { replace: true }), [data.manga.id, navigate]);
  const close = useCallback(() => navigate(`/app/manga/${data.manga.id}`), [data.manga.id, navigate]);
  const end = useCallback(() => setEnded(true), []);
  const tap = useCallback(() => {
    setPanel(null);
    setBars((b) => !b);
  }, []);

  // On a phone the controls lie over the page: they leave by themselves the first time.
  useEffect(() => {
    if (roomy) return;
    const id = window.setTimeout(() => setBars(false), 3500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') return panel ? setPanel(null) : ended ? setEnded(false) : document.fullscreenElement ? undefined : close();
      if (e.key.toLowerCase() === 'f') return toggleFull();
      if (scroll || ended) return;
      const dir = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, PageDown: 1, ArrowDown: 1, ' ': e.shiftKey ? -1 : 1, PageUp: -1, ArrowUp: -1 }[e.key] as 1 | -1 | undefined;
      if (dir) {
        e.preventDefault();
        book.current?.turn(dir);
      } else if (e.key === 'Home') setPage(0);
      else if (e.key === 'End') setPage(pages.length - 1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close, ended, pages.length, panel, rtl, scroll]);

  const toggleFull = () => void (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.())?.catch(() => undefined);
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  // Only the strip moves: scrollIntoView would slide the whole reader along with it.
  useEffect(() => {
    const box = strip.current;
    const one = box?.children[page] as HTMLElement | undefined;
    if (box && one) box.scrollLeft = one.offsetLeft - (box.clientWidth - one.offsetWidth) / 2;
  }, [page, panel]);
  // The app's page behind must not move.
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => void (document.body.style.overflow = old);
  }, []);

  const label = on.length > 1 ? `${num(on[0]! + 1)}–${num(on.at(-1)! + 1)}` : num(page + 1);
  const finished = (
    <div className="glass-edge mx-auto max-w-md rounded-3xl p-7 text-center" data-testid="chapter-end">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-mint/30 to-cyan/10 text-mint"><PartyPopper className="h-7 w-7" /></span>
      <h2 className="mt-4 font-display text-xl font-black">{r.done(num(data.number))}</h2>
      {!data.next && <p className="mt-2 text-ink-muted">{r.last}</p>}
      <div className="mt-6 flex flex-col gap-3">
        {data.next && <button type="button" className="btn-primary" onClick={() => go(data.next!.id)}><BookOpen className="h-4 w-4" /> {r.nextChapter} · {num(data.next.number)}</button>}
        <button type="button" className="btn-ghost" onClick={close}>{r.back}</button>
        <button type="button" className="flex items-center justify-center gap-2 py-1 text-sm font-bold text-ink-muted hover:text-ink" onClick={() => { setEnded(false); setPage(0); }}><RotateCcw className="h-4 w-4" /> {r.again}</button>
      </div>
    </div>
  );

  // Where the controls lie over the page, turning or scrolling clears them off it.
  const touch = useRef({ x: 0, y: 0 });
  const clearBars = (e: PointerEvent) => {
    if (bars && !roomy && e.buttons && Math.hypot(e.clientX - touch.current.x, e.clientY - touch.current.y) > 24) setBars(false);
  };

  const inset = bars && roomy ? { top: 68, bottom: 84 } : { top: 0, bottom: 0 };
  return (
    <div ref={root} className="fixed inset-0 z-40 overflow-hidden bg-void" data-testid="reader">
      {/* The reading table: the cover's colours, far out of focus. */}
      {data.manga.coverUrl && <img src={data.manga.coverUrl} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-20 blur-3xl" />}
      <div className="absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_45%,transparent,rgba(5,6,10,.85))]" />

      <main className={`absolute inset-x-0 ${settings.light === 'normal' ? '' : `paper-${settings.light}`}`} style={inset} aria-label={`${r.page} ${label}`} onPointerDownCapture={(e) => (touch.current = { x: e.clientX, y: e.clientY })} onPointerMoveCapture={clearBars}>
        {scroll ? (
          <PageScroll pages={pages} page={page} width={Math.min(screen.w, 820) * width} onPage={setPage} onTap={tap} label={(i) => `${r.page} ${num(i + 1)}`} end={finished} />
        ) : (
          <div className={`absolute ${roomy ? 'inset-x-5 inset-y-2' : 'inset-0'}`}>
            <Book ref={book} pages={pages} rtl={rtl} two={two} page={page} onPage={setPage} onEnd={end} onTap={tap} onZoom={setZoom} />
          </div>
        )}
      </main>

      {ended && !scroll && <div className="absolute inset-0 z-20 grid animate-rise place-items-center overflow-y-auto bg-void/75 p-5 backdrop-blur-md" onClick={(e) => e.target === e.currentTarget && setEnded(false)}>{finished}</div>}

      <header className={`absolute inset-x-0 top-0 z-30 flex items-center gap-2 border-b border-white/10 bg-void/70 px-3 py-3 backdrop-blur-xl transition duration-300 sm:px-5 ${bars ? '' : 'pointer-events-none -translate-y-full opacity-0'}`}>
        <Link to={`/app/manga/${data.manga.id}`} className={round} aria-label={r.close}><X className="h-4 w-4" /></Link>
        <div className="min-w-0 flex-1 px-1">
          <p dir="auto" className="truncate text-start font-extrabold leading-tight">{data.manga.title}</p>
          <p className="truncate text-xs text-ink-muted">{t.chapter(num(data.number))}{data.title ? ` · ${data.title}` : ''}</p>
        </div>
        <button type="button" className={`${round} hidden sm:grid`} onClick={() => (scroll ? setWidth(Math.max(0.5, width - 0.15)) : book.current?.zoomBy(1 / 1.5))} disabled={scroll ? width <= 0.5 : zoom <= 1} aria-label={r.zoomOut}><ZoomOut className="h-4 w-4" /></button>
        <button type="button" className={`${round} hidden sm:grid`} onClick={() => (scroll ? setWidth(Math.min(1.6, width + 0.15)) : book.current?.zoomBy(1.5))} disabled={scroll ? width >= 1.6 : zoom >= 4} aria-label={r.zoomIn}><ZoomIn className="h-4 w-4" /></button>
        <button type="button" className={round} onClick={toggleFull} aria-label={r.fullscreen}>{full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}</button>
        <button type="button" className={`${round} ${panel === 'settings' ? 'border-cyan/60 text-cyan' : ''}`} onClick={() => setPanel(panel === 'settings' ? null : 'settings')} aria-expanded={panel === 'settings'} aria-label={r.settings}><SlidersHorizontal className="h-4 w-4" /></button>
      </header>

      {bars && panel === 'settings' && (
        <div className="absolute end-3 top-[76px] z-30 w-[min(340px,calc(100vw-24px))] animate-rise space-y-4 rounded-2xl border border-white/10 bg-void/90 p-4 shadow-panel backdrop-blur-xl sm:end-5" data-testid="reader-settings">
          <Choice label={r.layout} value={settings.layout} options={r.layouts} onChange={(v) => change('layout', v)} />
          {!scroll && <Choice label={r.show} value={settings.show} options={r.shows} onChange={(v) => change('show', v)} />}
          <Choice label={r.light} value={settings.light} options={r.lights} onChange={(v) => change('light', v)} />
          {!scroll && <p className="text-xs text-ink-dim">{r.tip}</p>}
        </div>
      )}

      {bars && panel === 'pages' && (
        <div ref={strip} dir={rtl ? 'rtl' : 'ltr'} className="slim-scroll absolute inset-x-0 bottom-[76px] z-30 flex animate-rise gap-2 overflow-x-auto border-t border-white/10 bg-void/80 p-3 backdrop-blur-xl" data-testid="all-pages">
          {pages.map((p, i) => (
            <button key={p.number} type="button" onClick={() => { setPage(i); setEnded(false); }} className={`relative h-28 shrink-0 overflow-hidden rounded-lg border-2 transition ${on.includes(i) ? 'border-cyan' : 'border-transparent opacity-60 hover:opacity-100'}`} style={{ aspectRatio: `${p.width} / ${Math.min(p.height, p.width * 1.6)}` }} aria-label={`${r.page} ${num(i + 1)}`}>
              <img src={p.url} alt="" loading="lazy" className="book-paper h-full w-full object-cover object-top" />
              <span className="absolute inset-x-0 bottom-0 bg-void/70 text-center font-hud text-[10px]">{num(i + 1)}</span>
            </button>
          ))}
        </div>
      )}

      <footer className={`absolute inset-x-0 bottom-0 z-30 flex h-[76px] items-center gap-2 border-t border-white/10 bg-void/70 px-3 backdrop-blur-xl transition duration-300 sm:gap-3 sm:px-5 ${bars ? '' : 'pointer-events-none translate-y-full opacity-0'}`}>
        <button type="button" className={`${round} ${panel === 'pages' ? 'border-cyan/60 text-cyan' : ''}`} onClick={() => setPanel(panel === 'pages' ? null : 'pages')} aria-expanded={panel === 'pages'} aria-label={r.allPages}><GalleryHorizontal className="h-4 w-4" /></button>
        {/* Left and right are the book's own here, whatever the language of the site. */}
        <div dir={rtl ? 'rtl' : 'ltr'} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button type="button" className={round} disabled={!data.previous} onClick={() => go(data.previous?.id)} aria-label={r.previousChapter} title={r.previousChapter}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
          <input type="range" min={0} max={pages.length - 1} value={page} onChange={(e) => { setPage(Number(e.target.value)); setEnded(false); }} className="min-w-0 flex-1 accent-cyan" aria-label={r.page} aria-valuetext={label} />
          <button type="button" className={round} disabled={!data.next} onClick={() => go(data.next?.id)} aria-label={r.nextChapter} title={r.nextChapter}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
        </div>
        <span dir="ltr" className="min-w-14 text-center font-hud text-sm text-ink-muted" data-testid="page-label">{label} / {num(pages.length)}</span>
      </footer>
    </div>
  );
}

export function MangaReader() {
  const { id = '', ch = '' } = useParams();
  const { t: app, lang } = useI18n();
  const t = useMangaText();
  const state = useLive();
  const { pathname } = useLocation();
  const [data, setData] = useState<ChapterPages | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (state === 'loading') return;
    const ctrl = new AbortController();
    setError(null);
    setData((d) => (d?.id === ch ? d : null));
    mangaApi.chapter(ch, lang, ctrl.signal).then(setData, (e: Error) => e.name !== 'AbortError' && setError(e));
    return () => ctrl.abort();
  }, [ch, lang, state, tries]);

  if (error) {
    const status = error instanceof LiveError ? error.status : 0;
    const back = <Link to={`/app/manga/${id}`} className="btn-ghost">{app.common.back}</Link>;
    return (
      <div className="grid min-h-screen place-items-center p-5">
        {status === 401 ? (
          <Empty icon={<BookOpen />} title={t.signIn} copy={t.signInCopy} action={<Link to={`/login?next=${encodeURIComponent(pathname)}`} className="btn-primary">{t.signIn}</Link>} />
        ) : (
          <Empty icon={<BookOpen />} title={[400, 404].includes(status) ? app.common.notFound : (error as Error).message} action={<div className="flex gap-3">{![400, 404].includes(status) && <button type="button" className="btn-primary" onClick={() => setTries(tries + 1)}>{t.retry}</button>}{back}</div>} />
        )}
      </div>
    );
  }
  if (!data) return <PageLoader />;
  return <Reader key={data.id} data={data} />;
}
