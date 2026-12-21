// Watch and reading history. Watching comes from the live API (every episode
// opened, embedded partner players included); reading from the local manga reader.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Clock3, History as HistoryIcon, Play, RotateCcw, Tv } from 'lucide-react';
import { live, progressApi, type HistoryItem } from '@/api/live';
import { mangaById } from '@/data/catalog';
import { useI18n } from '@/i18n/I18nProvider';
import { useTitlesText } from '@/i18n/titles';
import { clock } from '@/i18n/stream';
import { useProgress } from '@/lib/progress';
import { Empty, PageLoader } from '@/components/ui/Feedback';
import { Cover } from '@/components/ui/Cover';

type Filter = 'all' | 'inProgress' | 'finished';

function useSignedIn() {
  useEffect(() => void live.restore(), []);
  return useSyncExternalStore(
    (l) => live.subscribe(l),
    () => (live.ready === undefined ? 'loading' : live.me ? `in:${live.me.user.id}` : 'out'),
  );
}

/** Watched episodes, newest first; the older "continue" list if the server has no history yet. */
export function useWatchHistory() {
  const state = useSignedIn();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  useEffect(() => {
    if (state === 'loading') return;
    if (!state.startsWith('in:')) {
      setItems([]);
      return;
    }
    let off = false;
    progressApi
      .history()
      .then((r) => r.items)
      .catch(() =>
        progressApi.continue().then(
          (r) =>
            r.items
              .filter((c) => c.episodeId)
              .map<HistoryItem>((c) => ({
                animeId: c.animeId,
                animeTitle: c.animeTitle,
                coverUrl: null,
                episodeId: c.episodeId!,
                episodeNumber: c.episodeNumber ?? 0,
                episodeTitle: null,
                positionSeconds: c.positionSeconds,
                durationSeconds: c.durationSeconds,
                completionPercentage: c.completionPercentage,
                completed: false,
                watchedAt: new Date().toISOString(),
              })),
          () => [] as HistoryItem[],
        ),
      )
      .then((list) => !off && setItems(list));
    return () => {
      off = true;
    };
  }, [state]);
  return items;
}

function dayGroup(iso: string): 'today' | 'yesterday' | 'thisWeek' | 'earlier' {
  const d = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const diff = (start.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400_000;
  if (diff <= 0) return 'today';
  if (diff <= 1) return 'yesterday';
  if (diff < 7) return 'thisWeek';
  return 'earlier';
}

export function HistoryRow({ h }: { h: HistoryItem }) {
  const tt = useTitlesText();
  const { num, lang } = useI18n();
  const pct = h.completed ? 100 : Math.round(h.completionPercentage);
  const time = new Date(h.watchedAt).toLocaleTimeString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: 'numeric', minute: '2-digit' });
  return (
    <Link to={`/app/title/${h.animeId}/${h.episodeId}`} className="panel group flex items-center gap-3 p-2.5 transition duration-300 hover:-translate-y-0.5 hover:border-orange/40 sm:gap-4 sm:p-3" data-testid="history-item">
      <div className="holo relative h-20 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10 sm:h-24 sm:w-16">
        {h.coverUrl ? <img src={h.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" /> : <Cover title={h.animeTitle} accent="#ff7a1a" className="h-full w-full text-[10px]" />}
        {h.completed && (
          <span className="absolute inset-x-0 bottom-0 grid place-items-center bg-mint/85 py-0.5 text-void">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-start font-extrabold transition group-hover:text-orange">{h.animeTitle}</p>
        <p className="truncate text-sm text-ink-muted">
          {tt.home.episodeOf(num(h.episodeNumber))}
          {h.episodeTitle ? ` — ${h.episodeTitle}` : ''}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div className={`h-full rounded-full ${h.completed ? 'bg-gradient-to-r from-mint to-cyan' : 'bg-gradient-to-r from-plasma to-orange shadow-[0_0_10px_rgba(255,122,26,.8)]'}`} style={{ width: `${Math.max(pct, 3)}%` }} />
          </div>
          <span dir="ltr" className="shrink-0 font-hud text-[11px] text-ink-dim">{h.completed ? '100%' : h.positionSeconds ? clock(h.positionSeconds) : `${pct}%`}</span>
        </div>
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
        <span className="font-hud text-[11px] text-ink-dim">{time}</span>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${h.completed ? 'border border-white/10 bg-white/[0.05] text-ink-muted' : 'bg-gradient-to-r from-orange to-plasma text-void shadow-[0_0_16px_rgba(255,122,26,.45)]'}`}>
          {h.completed ? <RotateCcw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          {h.completed ? tt.hist.again : tt.hist.resume}
        </span>
      </div>
    </Link>
  );
}

export function HistoryPage() {
  const { t, num } = useI18n();
  const tt = useTitlesText();
  const h = tt.hist;
  const { progress, version } = useProgress();
  void version;
  const reading = Object.entries(progress.readingHistory());
  const items = useWatchHistory();
  const [filter, setFilter] = useState<Filter>('all');

  const shown = useMemo(() => (items ?? []).filter((x) => (filter === 'all' ? true : filter === 'finished' ? x.completed : !x.completed)), [items, filter]);
  const groups = useMemo(() => {
    const order = ['today', 'yesterday', 'thisWeek', 'earlier'] as const;
    const by = new Map<string, HistoryItem[]>();
    for (const x of shown) {
      const g = dayGroup(x.watchedAt);
      by.set(g, [...(by.get(g) ?? []), x]);
    }
    return order.filter((g) => by.has(g)).map((g) => ({ key: g, items: by.get(g)! }));
  }, [shown]);
  const stats = useMemo(() => {
    const list = items ?? [];
    const seconds = list.reduce((s, x) => s + (x.completed ? x.durationSeconds || x.positionSeconds : x.positionSeconds), 0);
    return { episodes: list.length, finished: list.filter((x) => x.completed).length, hours: Math.round((seconds / 3600) * 10) / 10 };
  }, [items]);

  return (
    <div>
      <section className="glass-edge relative overflow-hidden px-5 py-7 sm:px-8">
        <div className="pointer-events-none absolute -top-20 end-0 h-56 w-56 rounded-full bg-magenta/20 blur-3xl" />
        <p className="hud-label relative flex items-center gap-2"><HistoryIcon className="h-3.5 w-3.5" /> {h.kicker}</p>
        <h1 className="relative mt-2 bg-gradient-to-br from-white via-plasma to-orange bg-clip-text font-display text-3xl font-black text-transparent sm:text-5xl">{h.title}</h1>
        <div className="relative mt-6 grid grid-cols-3 gap-2 sm:max-w-lg sm:gap-3">
          {([
            ['episodes', stats.episodes, Tv],
            ['finished', stats.finished, CheckCircle2],
            ['hours', stats.hours, Clock3],
          ] as const).map(([k, v, Icon]) => (
            <div key={k} className="rounded-2xl border border-white/10 bg-void/40 p-3 backdrop-blur-md">
              <Icon className="h-4 w-4 text-cyan" />
              <p dir="ltr" className="mt-1 text-start font-display text-2xl font-black rtl:text-end">{num(v)}</p>
              <p className="text-xs text-ink-muted">{h.stats[k]}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(['all', 'inProgress', 'finished'] as const).map((f) => (
          <button key={f} type="button" className={`chip ${filter === f ? 'chip-on' : ''}`} onClick={() => setFilter(f)}>{h[f]}</button>
        ))}
      </div>

      <section className="mt-4" data-testid="watch-history">
        {items === null ? (
          <PageLoader />
        ) : !shown.length ? (
          <Empty icon={<Tv className="h-6 w-6" />} title={h.none} action={<Link to="/app/series" className="btn-primary">{h.browse}</Link>} />
        ) : (
          <div className="space-y-7">
            {groups.map((g) => (
              <div key={g.key}>
                <h2 className="mb-3 flex items-center gap-3 font-hud text-xs uppercase tracking-[0.22em] text-cyan">
                  {h[g.key]}
                  <span className="h-px flex-1 bg-gradient-to-r from-cyan/40 to-transparent rtl:bg-gradient-to-l" />
                </h2>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {g.items.map((x) => <HistoryRow key={x.episodeId} h={x} />)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-black">{t.history.read}</h2>
        <div className="neon-rule" />
        {reading.length ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {reading.map(([mangaId, chapters]) => (
              <Link key={mangaId} to={`/app/manga/${mangaId}`} className="panel flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-orange/40">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan/10 text-cyan"><BookOpen className="h-5 w-5" /></span>
                <span className="min-w-0">
                  <span className="block truncate font-extrabold">{mangaById(mangaId)?.title ?? mangaId}</span>
                  <span className="block text-sm text-ink-muted">{t.history.chaptersRead(num(chapters.length), num(chapters.at(-1) ?? 0))}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-4"><Empty title={t.history.noneRead} action={<Link to="/app/manga" className="btn-primary">{t.home.read}</Link>} /></div>
        )}
      </section>
    </div>
  );
}
