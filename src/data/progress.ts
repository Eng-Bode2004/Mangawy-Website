// Watch history, reading history, watchlist, and ratings, kept in
// this browser. XP is counted on the server (src/api/arena.ts).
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

export interface ProgressData {
  episodes: Record<string, EpisodeProgress>;
  chapters: Record<string, number>;
  started: Record<string, number>;
  watchlist: string[];
  ratings: Record<string, number>;
}

export const emptyProgress = (): ProgressData => ({
  episodes: {},
  chapters: {},
  started: {},
  watchlist: [],
  ratings: {},
});

/** Credits count as done. */
export const isFinished = (p: EpisodeProgress) => p.duration > 0 && p.position >= p.duration * 0.92;
export const fractionOf = (p: EpisodeProgress) => (p.duration === 0 ? 0 : Math.min(1, Math.max(0, p.position / p.duration)));
export const remainingOf = (p: EpisodeProgress) => Math.max(0, p.duration - p.position);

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

  /** Records playback. */
  saveEpisode(animeId: string, episode: number, position: number, duration: number) {
    const key = epKey(animeId, episode);
    const p: EpisodeProgress = {
      animeId,
      episode,
      position: Math.min(Math.max(0, Math.round(position)), duration),
      duration,
      updatedAt: this.now(),
    };
    this.data.started[animeId] ??= p.updatedAt;
    this.data.episodes[key] = p;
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
}
