// Watch history, reading history, watchlist, ratings and the XP log.
// Same rules as the mobile app's ProgressStore
// (Mobile app/lib/features/home/data/progress_store.dart).

export interface EpisodeProgress {
  animeId: string;
  episode: number;
  /** Seconds watched / total seconds. */
  position: number;
  duration: number;
  updatedAt: number;
}

export type ActivityKind = 'episode' | 'chapter' | 'trivia' | 'challenge';

/** Something that earned XP. `ref` is "anime#ep", "manga#ch", the number of
 * correct trivia answers, or the claimed challenge key. */
export interface Activity {
  kind: ActivityKind;
  ref: string;
  at: number;
  xp: number;
}

export interface ProgressData {
  episodes: Record<string, EpisodeProgress>;
  chapters: Record<string, number>;
  log: Activity[];
  started: Record<string, number>;
  watchlist: string[];
  ratings: Record<string, number>;
}

export const XP = { episode: 10, chapter: 5, triviaPerCorrect: 15 } as const;

export const emptyProgress = (): ProgressData => ({
  episodes: {},
  chapters: {},
  log: [],
  started: {},
  watchlist: [],
  ratings: {},
});

/** Credits count as done. */
export const isFinished = (p: EpisodeProgress) => p.duration > 0 && p.position >= p.duration * 0.92;
export const fractionOf = (p: EpisodeProgress) => (p.duration === 0 ? 0 : Math.min(1, Math.max(0, p.position / p.duration)));
export const remainingOf = (p: EpisodeProgress) => Math.max(0, p.duration - p.position);

/** Monday 00:00 of `now`'s week (local time). */
export function weekStart(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - weekday);
  return d;
}

const epKey = (animeId: string, episode: number) => `${animeId}#${episode}`;

/**
 * Methods over a `ProgressData` object. Every change calls `onChange` with
 * the new data so the caller can save it.
 */
export class Progress {
  readonly data: ProgressData;
  private readonly onChange: (data: ProgressData) => void;
  readonly now: () => number;

  constructor(data: ProgressData, onChange: (data: ProgressData) => void = () => {}, now: () => number = Date.now) {
    this.data = data;
    this.onChange = onChange;
    this.now = now;
  }

  private changed() {
    this.onChange(this.data);
  }

  // ── Watching ──────────────────────────────────────────────────────────

  episode(animeId: string, episode: number): EpisodeProgress | undefined {
    return this.data.episodes[epKey(animeId, episode)];
  }

  /** Records playback. Finishing an episode for the first time earns XP. */
  saveEpisode(animeId: string, episode: number, position: number, duration: number) {
    const key = epKey(animeId, episode);
    const before = this.data.episodes[key];
    const p: EpisodeProgress = {
      animeId,
      episode,
      position: Math.min(Math.max(0, Math.round(position)), duration),
      duration,
      updatedAt: this.now(),
    };
    this.data.started[animeId] ??= p.updatedAt;
    this.data.episodes[key] = p;
    const logged = this.data.log.some((a) => a.kind === 'episode' && a.ref === key);
    if (isFinished(p) && !(before && isFinished(before)) && !logged) {
      this.data.log.push({ kind: 'episode', ref: key, at: p.updatedAt, xp: XP.episode });
    }
    this.changed();
  }

  /** Started but not finished, most recent first. */
  continueWatching(): EpisodeProgress[] {
    return Object.values(this.data.episodes)
      .filter((p) => !isFinished(p) && p.position >= 5)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /** Every series touched, most recent first, each with its episodes. */
  watchedSeries(): { animeId: string; episodes: EpisodeProgress[] }[] {
    const by = new Map<string, EpisodeProgress[]>();
    for (const p of Object.values(this.data.episodes)) {
      by.set(p.animeId, [...(by.get(p.animeId) ?? []), p]);
    }
    const latest = (l: EpisodeProgress[]) => Math.max(...l.map((p) => p.updatedAt));
    return [...by.entries()]
      .sort((a, b) => latest(b[1]) - latest(a[1]))
      .map(([animeId, episodes]) => ({ animeId, episodes: episodes.sort((a, b) => a.episode - b.episode) }));
  }

  episodesFinished(): number {
    return Object.values(this.data.episodes).filter(isFinished).length;
  }

  firstWatched(animeId: string): number | undefined {
    return this.data.started[animeId];
  }

  /** Highest episode finished (0 if none). */
  watchedUpTo(animeId: string): number {
    let top = 0;
    for (const p of Object.values(this.data.episodes)) {
      if (p.animeId === animeId && isFinished(p) && p.episode > top) top = p.episode;
    }
    return top;
  }

  // ── Watchlist & ratings ───────────────────────────────────────────────

  inWatchlist(id: string) {
    return this.data.watchlist.includes(id);
  }

  toggleWatchlist(id: string) {
    const list = this.data.watchlist;
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    else list.push(id);
    this.changed();
  }

  /** 1..5 stars; 0 removes the rating. */
  rate(id: string, stars: number) {
    if (stars <= 0) delete this.data.ratings[id];
    else this.data.ratings[id] = Math.min(5, Math.max(1, Math.round(stars)));
    this.changed();
  }

  rating(id: string): number {
    return this.data.ratings[id] ?? 0;
  }

  // ── Reading ───────────────────────────────────────────────────────────

  chapterRead(mangaId: string, chapter: number) {
    return `${mangaId}#${chapter}` in this.data.chapters;
  }

  chaptersRead(): number {
    return Object.keys(this.data.chapters).length;
  }

  markChapterRead(mangaId: string, chapter: number) {
    const key = `${mangaId}#${chapter}`;
    if (key in this.data.chapters) return;
    const t = this.now();
    this.data.chapters[key] = t;
    this.data.log.push({ kind: 'chapter', ref: key, at: t, xp: XP.chapter });
    this.changed();
  }

  /** Chapters read per manga id, sorted. */
  readingHistory(): Record<string, number[]> {
    const out: Record<string, number[]> = {};
    for (const k of Object.keys(this.data.chapters)) {
      const i = k.lastIndexOf('#');
      (out[k.slice(0, i)] ??= []).push(Number(k.slice(i + 1)));
    }
    for (const l of Object.values(out)) l.sort((a, b) => a - b);
    return out;
  }

  // ── Trivia & challenges ───────────────────────────────────────────────

  recordTrivia(correct: number) {
    this.data.log.push({ kind: 'trivia', ref: String(correct), at: this.now(), xp: correct * XP.triviaPerCorrect });
    this.changed();
  }

  triviaBest(): number {
    return this.data.log.filter((a) => a.kind === 'trivia').reduce((m, a) => Math.max(m, Number(a.ref)), 0);
  }

  claimed(key: string) {
    return this.data.log.some((a) => a.kind === 'challenge' && a.ref === key);
  }

  claim(key: string, xp: number) {
    if (this.claimed(key)) return;
    this.data.log.push({ kind: 'challenge', ref: key, at: this.now(), xp });
    this.changed();
  }

  // ── XP ────────────────────────────────────────────────────────────────

  xp(): number {
    return this.data.log.reduce((s, a) => s + a.xp, 0);
  }

  xpSince(from: number): number {
    return this.data.log.filter((a) => a.at >= from).reduce((s, a) => s + a.xp, 0);
  }

  /** Activities from `from` on (and before `until`, when given). */
  since(from: number, kind?: ActivityKind, until?: number): Activity[] {
    return this.data.log.filter((a) => a.at >= from && (until === undefined || a.at < until) && (!kind || a.kind === kind));
  }
}
