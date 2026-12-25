// Live anime pages backed by the Mangawy API:
//   /app/series and /app/movies — the whole catalogue split by kind
//   /app/discover               — advanced discovery (7 ways to search)
// Title and player pages live in Watch.tsx (/app/title/:animeId…).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, BookText, Building2, CalendarRange, Clapperboard, Film, ImageUp, Mic, Search, Sparkles, Tags, Tv, UserRound } from 'lucide-react';
import { catalogApi, discoverApi, type AnimeCard, type DiscoverCard, type DiscoverQuery, type ImageMatch, type TitleKind } from '@/api/live';
import { useI18n } from '@/i18n/I18nProvider';
import { useTitlesText } from '@/i18n/titles';
import { clock } from '@/i18n/stream';
import { Cover } from '@/components/ui/Cover';
import { Alert, Empty, PageLoader, Spinner } from '@/components/ui/Feedback';

// ── Shared pieces ────────────────────────────────────────────────────────

export function Poster({ card, className = '' }: { card: Pick<AnimeCard, 'title' | 'coverUrl'>; className?: string }) {
  return card.coverUrl ? (
    <img src={card.coverUrl} alt="" loading="lazy" className={`aspect-[2/3] w-full rounded-xl bg-white/5 object-cover ${className}`} />
  ) : (
    <Cover title={card.title} accent="#ff7a1a" className={`aspect-[2/3] w-full rounded-xl ${className}`} />
  );
}

export function TitleCard({ card, extra }: { card: AnimeCard; extra?: ReactNode }) {
  const t = useTitlesText();
  const { num } = useI18n();
  const ready = card.playableEpisodes > 0;
  return (
    <Link to={`/app/title/${card.id}`} className="group block" data-testid="title-card">
      <div className="holo relative overflow-hidden rounded-xl ring-1 ring-white/10 transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_18px_40px_-14px_rgba(255,122,26,.55),0_0_0_1px_rgba(255,122,26,.45)]">
        <Poster card={card} className="rounded-none transition duration-700 group-hover:scale-[1.06]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void/90 via-void/10 to-transparent" />
        <span className="absolute start-2 top-2 rounded-md border border-white/10 bg-void/50 px-1.5 py-0.5 font-hud text-[10px] uppercase tracking-wider text-ink-muted backdrop-blur-md">{t.kinds[card.kind] ?? card.format}</span>
        {card.averageScore != null && <span className="absolute end-2 top-2 rounded-md border border-white/10 bg-void/50 px-1.5 py-0.5 font-hud text-[10px] text-plasma backdrop-blur-md">★ {num(card.averageScore, { maximumFractionDigits: 1 })}</span>}
        <span className={`absolute inset-x-2 bottom-2 rounded-md px-1.5 py-0.5 text-center text-[11px] font-bold backdrop-blur-md ${ready ? 'bg-gradient-to-r from-orange to-plasma text-void shadow-[0_0_16px_rgba(255,122,26,.5)]' : 'border border-white/10 bg-void/60 text-ink-dim'}`}>
          {ready ? (card.kind === 'movie' ? t.movieReady : t.episodesReady(num(card.playableEpisodes))) : t.comingSoon}
        </span>
      </div>
      <p dir="auto" className="mt-2 line-clamp-2 text-start font-bold transition group-hover:text-orange">{card.title}</p>
      <p className="text-xs text-ink-muted">{[card.seasonYear, card.kind === 'series' && card.episodeCount ? `${num(card.episodeCount)} ep` : null, card.genres.slice(0, 2).map((g) => g.name).join(' · ')].filter(Boolean).join(' · ')}</p>
      {card.creator && <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-[#B79CFF]"><bdi className="truncate">{card.creator.name}</bdi>{card.creator.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-cyan" />}</p>}
      {extra}
    </Link>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{children}</div>;
}

function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const t = useTitlesText();
  const { num } = useI18n();
  if (pages <= 1) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-3">
      <button type="button" className="btn-ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t.prev}</button>
      <span className="text-sm text-ink-muted">{t.page(num(page), num(pages))}</span>
      <button type="button" className="btn-ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t.next}</button>
    </div>
  );
}

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return v;
}

// ── Series / Movies ──────────────────────────────────────────────────────

export function TitleBrowse({ kind }: { kind: Extract<TitleKind, 'series' | 'movie'> }) {
  const t = useTitlesText();
  const { lang, num } = useI18n();
  const head = kind === 'movie' ? t.movies : t.series;
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? 'popular';
  const genre = params.get('genre') ?? '';
  const available = params.get('available') === '1';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const [text, setText] = useState(q);
  const debounced = useDebounced(text);
  const [genres, setGenres] = useState<{ name: string; slug: string }[]>([]);
  const [data, setData] = useState<{ items: AnimeCard[]; total: number; pages: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (debounced !== q) set({ q: debounced.trim() || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    catalogApi.genres(lang).then((r) => setGenres(r.items), () => setGenres([]));
  }, [lang]);

  useEffect(() => {
    const ctrl = new AbortController();
    setData(null);
    catalogApi
      .search({ kind, q: q || undefined, sort, genre: genre || undefined, available: available ? 'true' : undefined, page, limit: 30, lang }, ctrl.signal)
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e) => (e as Error).name !== 'AbortError' && setError((e as Error).message));
    return () => ctrl.abort();
  }, [kind, q, sort, genre, available, page, lang]);

  return (
    <div>
      <p className="hud-label">{head.kicker}</p>
      <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{head.title}</h1>
      <p className="mt-2 text-ink-muted">{head.copy}</p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-ink-dim" />
          <input className="field ps-9" placeholder={t.search} value={text} onChange={(e) => setText(e.target.value)} aria-label={t.search} />
        </label>
        <select className="field w-auto" value={genre} onChange={(e) => set({ genre: e.target.value || null })} aria-label={t.allGenres}>
          <option value="">{t.allGenres}</option>
          {genres.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
        </select>
        <button type="button" onClick={() => set({ available: available ? null : '1' })} className={`chip ${available ? 'chip-on' : ''}`}>{t.watchable}</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {Object.entries(t.sorts).map(([k, label]) => (
          <button key={k} type="button" onClick={() => set({ sort: k === 'popular' ? null : k })} className={`chip ${sort === k ? 'chip-on' : ''}`}>{label}</button>
        ))}
        {data && <span className="ms-auto text-sm text-ink-muted" data-testid="result-count">{t.results(num(data.total))}</span>}
      </div>

      <div className="mt-6">
        {error ? (
          <Alert>{error}</Alert>
        ) : !data ? (
          <PageLoader />
        ) : data.items.length === 0 ? (
          <Empty icon={kind === 'movie' ? <Film className="h-6 w-6" /> : <Tv className="h-6 w-6" />} title={t.empty} />
        ) : (
          <Grid>{data.items.map((a) => <TitleCard key={a.id} card={a} />)}</Grid>
        )}
        {data && <Pager page={page} pages={data.pages} onPage={(p) => { set({ page: String(p) }); window.scrollTo(0, 0); }} />}
      </div>
    </div>
  );
}

// ── Advanced discovery ───────────────────────────────────────────────────

type Mode = 'character' | 'voiceActor' | 'studio' | 'genres' | 'year' | 'visual' | 'story';
const MODES: { id: Mode; icon: typeof Search }[] = [
  { id: 'character', icon: UserRound },
  { id: 'voiceActor', icon: Mic },
  { id: 'studio', icon: Building2 },
  { id: 'genres', icon: Tags },
  { id: 'year', icon: CalendarRange },
  { id: 'visual', icon: ImageUp },
  { id: 'story', icon: BookText },
];

interface Suggestion {
  key: string;
  label: string;
  sub?: string;
  image?: string | null;
  value: string;
}

export function DiscoverPage() {
  const t = useTitlesText();
  const d = t.discover;
  const { lang, num } = useI18n();
  const [params, setParams] = useSearchParams();
  const mode = (MODES.some((m) => m.id === params.get('by')) ? params.get('by') : 'character') as Mode;
  const value = params.get('v') ?? '';
  const kind = (params.get('kind') ?? '') as TitleKind | '';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const [text, setText] = useState(value);
  const debounced = useDebounced(text, 250);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [genres, setGenres] = useState<{ name: string; slug: string }[]>([]);
  const [themes, setThemes] = useState<{ name: string; count: number }[]>([]);
  const [themeFilter, setThemeFilter] = useState('');
  const [years, setYears] = useState<{ min: number; max: number } | null>(null);
  const [data, setData] = useState<{ items: DiscoverCard[]; total: number; pages: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visual, setVisual] = useState<{ preview: string; items: ImageMatch[] | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const switchMode = (m: Mode) => {
    setText('');
    setSuggestions([]);
    setVisual(null);
    setData(null);
    const next = new URLSearchParams();
    next.set('by', m);
    if (kind) next.set('kind', kind);
    setParams(next, { replace: true });
  };

  // Lists for the pickers.
  useEffect(() => {
    if (mode === 'genres' && !genres.length) {
      catalogApi.genres(lang).then((r) => setGenres(r.items), () => undefined);
      discoverApi.themes().then((r) => setThemes(r.items), () => undefined);
    }
    if (mode === 'year' && !years) discoverApi.years().then(setYears, () => setYears({ min: 1960, max: new Date().getFullYear() }));
  }, [mode, lang, genres.length, years]);

  // Type-ahead for character / voice actor / studio.
  useEffect(() => {
    setText(value);
  }, [mode, value]);
  useEffect(() => {
    const q = debounced.trim();
    if (!['character', 'voiceActor', 'studio'].includes(mode) || q.length < 2 || q === value) {
      setSuggestions([]);
      return;
    }
    const ctrl = new AbortController();
    const done = (s: Suggestion[]) => setSuggestions(s);
    if (mode === 'character')
      discoverApi.characters(q, ctrl.signal).then((r) => done(r.items.map((c) => ({ key: c.id, label: c.name, sub: c.anime.map((a) => a.title).join(' · '), image: c.imageUrl, value: c.name }))), () => undefined);
    else if (mode === 'voiceActor')
      discoverApi.voiceActors(q, ctrl.signal).then((r) => done(r.items.map((p) => ({ key: p.id, label: p.name, sub: [p.nativeName, d.roles(num(p.roles))].filter(Boolean).join(' · '), image: p.imageUrl, value: p.name }))), () => undefined);
    else discoverApi.studios(q, ctrl.signal).then((r) => done(r.items.map((s) => ({ key: s.name, label: s.name, sub: d.titlesCount(num(s.count)), value: s.name }))), () => undefined);
    return () => ctrl.abort();
  }, [debounced, mode, value, d, num]);

  // The search itself.
  const query = useMemo<DiscoverQuery | null>(() => {
    const base = { kind: kind || undefined, page, limit: 30, lang } as DiscoverQuery;
    const sel = (k: string) => params.get(k) ?? '';
    switch (mode) {
      case 'character':
        return value.length >= 2 ? { ...base, character: value } : null;
      case 'voiceActor':
        return value.length >= 2 ? { ...base, voiceActor: value } : null;
      case 'studio':
        return value.length >= 2 ? { ...base, studio: value, sort: 'popular' } : null;
      case 'story':
        return value.length >= 3 ? { ...base, description: value } : null;
      case 'genres':
        return sel('genres') || sel('themes') ? { ...base, genres: sel('genres') || undefined, themes: sel('themes') || undefined, sort: 'popular' } : null;
      case 'year': {
        const from = Number(sel('from')) || undefined;
        const to = Number(sel('to')) || undefined;
        return from || to ? { ...base, yearFrom: from, yearTo: to, sort: 'popular' } : null;
      }
      default:
        return null;
    }
  }, [mode, value, kind, page, lang, params]);

  useEffect(() => {
    if (!query) {
      setData(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    discoverApi
      .search(query, ctrl.signal)
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e) => (e as Error).name !== 'AbortError' && setError((e as Error).message))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [query]);

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setVisual({ preview, items: null });
    setError(null);
    try {
      const r = await discoverApi.image(file, lang);
      setVisual({ preview, items: r.items });
    } catch (e) {
      setVisual(null);
      setError((e as Error).message);
    }
  };

  const listParam = (k: 'genres' | 'themes') => (params.get(k) ?? '').split(',').filter(Boolean);
  const toggle = (k: 'genres' | 'themes', v: string) => {
    const cur = listParam(k);
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    set({ [k]: next.length ? next.join(',') : null });
  };

  const textMode = mode === 'character' || mode === 'voiceActor' || mode === 'studio' || mode === 'story';

  return (
    <div>
      <section className="glass-edge relative overflow-hidden px-5 py-7 sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -top-24 end-[-10%] h-64 w-64 rounded-full bg-cyan/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 start-[-5%] h-64 w-64 rounded-full bg-orange/25 blur-3xl" />
        <p className="hud-label relative flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" /> {d.kicker}</p>
        <h1 className="relative mt-2 max-w-3xl bg-gradient-to-br from-white via-plasma to-orange bg-clip-text font-display text-3xl font-black text-transparent sm:text-5xl">{d.title}</h1>
        <p className="relative mt-3 max-w-2xl text-ink-muted">{d.copy}</p>
      </section>

      <div className="-mx-4 mt-5 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 xl:grid-cols-7" role="tablist">
        {MODES.map(({ id, icon: Icon }) => {
          const on = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => switchMode(id)}
              className={`panel group w-36 shrink-0 p-3 text-start transition duration-300 hover:-translate-y-0.5 sm:w-auto ${on ? 'border-orange/60 shadow-[0_0_0_1px_rgba(255,122,26,.5),0_16px_40px_-16px_rgba(255,122,26,.8)]' : 'hover:border-cyan/40'}`}
            >
              <span className={`grid h-9 w-9 place-items-center rounded-xl transition ${on ? 'bg-gradient-to-br from-orange to-magenta text-void' : 'bg-white/[0.06] text-cyan group-hover:bg-cyan/15'}`}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className={`mt-2 block text-sm font-extrabold ${on ? 'text-ink' : 'text-ink-muted group-hover:text-ink'}`}>{d.modes[id]}</span>
              <span className="mt-0.5 block text-[11px] leading-snug text-ink-dim">{d.hints[id]}</span>
            </button>
          );
        })}
      </div>

      {/* z-30: the suggestion list must open over the results below, not under them. */}
      <div className="glass-edge relative z-30 mt-4 p-4 sm:p-5">
        {mode !== 'visual' && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-muted">{d.kind}:</span>
            {(['', 'series', 'movie'] as const).map((k) => (
              <button key={k || 'any'} type="button" className={`chip ${kind === k ? 'chip-on' : ''}`} onClick={() => set({ kind: k || null })}>
                {k ? t.kinds[k] : d.any}
              </button>
            ))}
          </div>
        )}

        {textMode && (
          <form
            className="relative"
            onSubmit={(e) => {
              e.preventDefault();
              setSuggestions([]);
              set({ v: text.trim() || null });
            }}
          >
            <div className="flex gap-2">
              {mode === 'story' ? (
                <textarea className="field min-h-[96px] flex-1" placeholder={d.placeholders.story} value={text} onChange={(e) => setText(e.target.value)} aria-label={d.modes.story} maxLength={400} />
              ) : (
                <label className="relative flex-1">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan" />
                  <input className="field ps-10 text-base" placeholder={d.placeholders[mode]} value={text} onChange={(e) => setText(e.target.value)} aria-label={d.modes[mode]} autoComplete="off" />
                </label>
              )}
              <button type="submit" className="btn-primary self-start">{d.find}</button>
            </div>
            {suggestions.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-white/10 bg-void/85 p-1.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,.9),0_0_0_1px_rgba(0,229,255,.15)] backdrop-blur-2xl" aria-label={d.suggestions}>
                {suggestions.map((s) => (
                  <li key={s.key}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-start transition hover:bg-gradient-to-r hover:from-orange/15 hover:to-transparent rtl:hover:bg-gradient-to-l"
                      onClick={() => {
                        setText(s.value);
                        setSuggestions([]);
                        set({ v: s.value });
                      }}
                    >
                      {s.image !== undefined && (s.image ? <img src={s.image} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/5"><UserRound className="h-4 w-4 text-ink-dim" /></span>)}
                      <span className="min-w-0">
                        <span dir="auto" className="block truncate text-start font-bold">{s.label}</span>
                        {s.sub && <span className="block truncate text-xs text-ink-muted">{s.sub}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
        )}

        {mode === 'genres' && (
          <div className="space-y-4">
            <div>
              <p className="label">{d.genres}</p>
              <div className="flex flex-wrap gap-2">
                {genres.map((g) => (
                  <button key={g.slug} type="button" className={`chip ${listParam('genres').includes(g.slug) ? 'chip-on' : ''}`} onClick={() => toggle('genres', g.slug)}>{g.name}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="label">{d.themes}</p>
              <input className="field mb-2 max-w-xs" placeholder={d.themeFilter} value={themeFilter} onChange={(e) => setThemeFilter(e.target.value)} />
              <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
                {themes
                  .filter((x) => listParam('themes').includes(x.name) || !themeFilter || x.name.toLowerCase().includes(themeFilter.toLowerCase()))
                  .slice(0, 80)
                  .map((x) => (
                    <button key={x.name} type="button" className={`chip ${listParam('themes').includes(x.name) ? 'chip-on' : ''}`} onClick={() => toggle('themes', x.name)}>
                      {x.name} <span className="text-ink-dim">{num(x.count)}</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {mode === 'year' && years && (
          <div className="flex flex-wrap items-end gap-3">
            {(['from', 'to'] as const).map((k) => (
              <label key={k} className="block">
                <span className="label">{d[k]}</span>
                <select className="field w-32" value={params.get(k) ?? ''} onChange={(e) => set({ [k]: e.target.value || null })}>
                  <option value="">—</option>
                  {Array.from({ length: years.max - years.min + 1 }, (_, i) => years.max - i).map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}

        {mode === 'visual' && (
          <div
            className="grid place-items-center rounded-2xl border-2 border-dashed border-cyan/30 bg-cyan/[0.03] p-8 text-center transition hover:border-cyan/60 hover:bg-cyan/[0.06]"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void pickImage(e.dataTransfer.files[0]);
            }}
          >
            {visual ? <img src={visual.preview} alt="" className="max-h-56 rounded-lg" /> : <ImageUp className="h-10 w-10 text-ink-dim" />}
            <button type="button" className="btn-ghost mt-4" onClick={() => fileRef.current?.click()}>{d.upload}</button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void pickImage(e.target.files?.[0])} />
            <p className="mt-2 max-w-md text-sm text-ink-muted">{d.visualHint}</p>
          </div>
        )}
      </div>

      <div className="mt-6" data-testid="discover-results">
        {error ? (
          <Alert>{error}</Alert>
        ) : mode === 'visual' ? (
          !visual ? null : !visual.items ? (
            <PageLoader />
          ) : visual.items.length === 0 ? (
            <Empty icon={<Clapperboard className="h-6 w-6" />} title={d.none} />
          ) : (
            <Grid>
              {visual.items.map((m) => (
                <TitleCard
                  key={m.id}
                  card={m}
                  extra={
                    <div className="mt-1 text-xs">
                      <p className="font-bold text-plasma">{d.similarity(num(m.match.similarity))}</p>
                      <p className="text-ink-muted">{d.episodeAt(m.match.episode != null ? num(m.match.episode) : null, clock(m.match.atSeconds))}</p>
                    </div>
                  }
                />
              ))}
            </Grid>
          )
        ) : !query ? (
          <Empty icon={<Sparkles className="h-6 w-6" />} title={d.idle} />
        ) : loading && !data ? (
          <PageLoader />
        ) : !data || data.items.length === 0 ? (
          <Empty icon={<Search className="h-6 w-6" />} title={d.none} />
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                {value && <h2 dir="auto" className="text-start font-display text-xl font-black">{d.resultsFor(value)}</h2>}
                <div className="neon-rule" />
              </div>
              <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-sm text-ink-muted backdrop-blur-md">
                {loading && <Spinner />}
                {t.results(num(data.total))}
              </span>
            </div>
            <Grid>
              {data.items.map((a) => (
                <TitleCard
                  key={a.id}
                  card={a}
                  extra={
                    a.match?.characters.length ? (
                      <div className="mt-1 space-y-0.5 text-xs text-ink-muted">
                        {a.match.characters.slice(0, 2).map((c) => (
                          <p key={c.name} className="truncate">
                            <span className="font-bold text-cyan">{c.name}</span>
                            {c.voiceActors.length ? ` · ${d.playsAs(c.voiceActors.slice(0, 2).join('، '))}` : ''}
                          </p>
                        ))}
                      </div>
                    ) : mode === 'studio' && a.studios.length ? (
                      <p className="mt-1 truncate text-xs text-cyan">{a.studios.join(' · ')}</p>
                    ) : mode === 'story' && a.match?.storyScore ? (
                      <p className="mt-1 text-xs text-cyan">{d.storyMatch}</p>
                    ) : null
                  }
                />
              ))}
            </Grid>
            <Pager page={page} pages={data.pages} onPage={(p) => { set({ page: String(p) }); window.scrollTo(0, 0); }} />
          </>
        )}
      </div>
    </div>
  );
}

// ── Home rows ────────────────────────────────────────────────────────────

/** The shape of a row still loading. */
export function RowGhost() {
  return (
    <div className="rail">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-[2/3] w-36 shrink-0 animate-pulse rounded-xl bg-white/[0.06] sm:w-44" />)}
    </div>
  );
}

/**
 * A live row of titles for the home page, scrolled sideways card by card.
 * It looks its titles up unless they are given in `cards`.
 */
export function TitleRow({ kind, title, kicker, seeAll, sort = 'popular', available, to, cards }: { cards?: AnimeCard[]; kind?: Extract<TitleKind, 'series' | 'movie'>; title: string; kicker: string; seeAll: string; sort?: string; available?: boolean; to?: string }) {
  const { lang } = useI18n();
  const [found, setItems] = useState<AnimeCard[] | null>(null);
  const given = !!cards;
  const items = cards ?? found;
  useEffect(() => {
    if (given) return;
    const ctrl = new AbortController();
    catalogApi.search({ kind, sort, available: available ? 'true' : undefined, limit: 14, lang }, ctrl.signal).then((r) => setItems(r.items), () => setItems([]));
    return () => ctrl.abort();
  }, [kind, sort, available, lang, given]);
  if (items && !items.length) return null;
  const link = to ?? (kind === 'movie' ? '/app/movies' : '/app/series');
  return (
    <section className="mt-12" data-testid={`row-${kind ?? 'all'}${available ? '-ready' : ''}${sort !== 'popular' ? `-${sort}` : ''}`}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="hud-label">{kicker}</p>
          <h2 className="mt-1 font-display text-2xl font-black">{title}</h2>
          <div className="neon-rule" />
        </div>
        <Link to={link} className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-sm font-bold text-plasma backdrop-blur-md transition hover:border-orange/50 hover:bg-orange/10">{seeAll}</Link>
      </div>
      {!items ? (
        <RowGhost />
      ) : (
        <div className="rail">
          {items.map((a) => (
            <div key={a.id} className="w-36 shrink-0 sm:w-44">
              <TitleCard card={a} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
