// Levels, weekly challenges, seasonal events, leaderboard and trivia.
// Same rules as the mobile app (Mobile app/lib/features/home/data/ranking.dart).

import { ART, type AnimeTitle } from './catalog';
import { weekStart, type Progress } from './progress';

// ── Levels ──────────────────────────────────────────────────────────────

export type RankTier = 'rookie' | 'apprentice' | 'adventurer' | 'challenger' | 'hero' | 'elite' | 'legend' | 'mythic';

export interface RankLevel {
  tier: RankTier;
  minXp: number;
  emoji: string;
  color: string;
}

export const RANK_LEVELS: RankLevel[] = [
  { tier: 'rookie', minXp: 0, emoji: '🌱', color: '#8BC34A' },
  { tier: 'apprentice', minXp: 100, emoji: '📘', color: '#3FA9F5' },
  { tier: 'adventurer', minXp: 300, emoji: '🧭', color: '#26A69A' },
  { tier: 'challenger', minXp: 600, emoji: '⚔️', color: '#FF8C42' },
  { tier: 'hero', minXp: 1000, emoji: '🛡️', color: '#7C5CFF' },
  { tier: 'elite', minXp: 1600, emoji: '💠', color: '#00B4D8' },
  { tier: 'legend', minXp: 2500, emoji: '🐉', color: '#E63946' },
  { tier: 'mythic', minXp: 4000, emoji: '👑', color: '#F2A900' },
];

/** Level reached with `xp`, plus progress toward the next one. */
export function levelFor(xp: number) {
  let i = 0;
  while (i + 1 < RANK_LEVELS.length && xp >= RANK_LEVELS[i + 1].minXp) i++;
  const level = RANK_LEVELS[i];
  const next = RANK_LEVELS[i + 1];
  const progress = next ? (xp - level.minXp) / (next.minXp - level.minXp) : 1;
  return { level, number: i + 1, next, progress: Math.min(1, Math.max(0, progress)) };
}

// ── Weekly challenges ───────────────────────────────────────────────────

export type ChallengeType = 'watchEpisodes' | 'startNewSeries' | 'finishMovie' | 'readChapters' | 'readDifferentManga' | 'triviaWin';
export type ChallengeTrack = 'anime' | 'manga' | 'trivia';

export interface Challenge {
  type: ChallengeType;
  track: ChallengeTrack;
  target: number;
  xp: number;
}

export const WEEKLY_CHALLENGES: Challenge[] = [
  { type: 'watchEpisodes', track: 'anime', target: 5, xp: 60 },
  { type: 'startNewSeries', track: 'anime', target: 1, xp: 40 },
  { type: 'finishMovie', track: 'anime', target: 1, xp: 40 },
  { type: 'readChapters', track: 'manga', target: 10, xp: 60 },
  { type: 'readDifferentManga', track: 'manga', target: 3, xp: 40 },
  { type: 'triviaWin', track: 'trivia', target: 1, xp: 30 },
];

/** A trivia round counts as won with this many correct answers. */
export const TRIVIA_WIN_AT = 3;

/** Claim key: one per challenge per week. */
export function challengeKey(c: Challenge, now: Date): string {
  const w = weekStart(now);
  return `${c.type}@${w.getFullYear()}-${w.getMonth() + 1}-${w.getDate()}`;
}

/** Progress this week toward `c` (capped at its target). */
export function challengeProgress(c: Challenge, store: Progress, anime: AnimeTitle[]): number {
  const from = weekStart(new Date(store.now())).getTime();
  let value: number;
  switch (c.type) {
    case 'watchEpisodes':
      value = store.since(from, 'episode').length;
      break;
    case 'startNewSeries':
      value = anime.filter((a) => {
        const t = store.firstWatched(a.id);
        return t !== undefined && t >= from;
      }).length;
      break;
    case 'finishMovie': {
      const movies = new Set(anime.filter((a) => a.kind === 'movie').map((a) => a.id));
      value = store.since(from, 'episode').filter((a) => movies.has(a.ref.split('#')[0])).length;
      break;
    }
    case 'readChapters':
      value = store.since(from, 'chapter').length;
      break;
    case 'readDifferentManga':
      value = new Set(store.since(from, 'chapter').map((a) => a.ref.split('#')[0])).size;
      break;
    case 'triviaWin':
      value = store.since(from, 'trivia').filter((a) => Number(a.ref) >= TRIVIA_WIN_AT).length;
      break;
  }
  return Math.min(value, c.target);
}

// ── Seasonal event ──────────────────────────────────────────────────────

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type EventTaskType = 'episodes' | 'chapters' | 'challenges' | 'triviaWins';

export interface EventTask {
  type: EventTaskType;
  target: number;
}

export const EVENT_TASKS: EventTask[] = [
  { type: 'episodes', target: 10 },
  { type: 'chapters', target: 15 },
  { type: 'challenges', target: 3 },
  { type: 'triviaWins', target: 2 },
];

const SEASON_BADGES: Record<Season, string> = { winter: '❄️', spring: '🌸', summer: '🏖️', autumn: '🍁' };

export interface SeasonalEvent {
  season: Season;
  start: Date;
  /** Exclusive. */
  end: Date;
  badge: string;
}

/** Meteorological seasons: winter = Dec–Feb, spring = Mar–May, … */
export function currentEvent(now: Date): SeasonalEvent {
  const m = now.getMonth() + 1;
  const season: Season = m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
  const startMonth = { winter: 12, spring: 3, summer: 6, autumn: 9 }[season];
  const startYear = season === 'winter' && m !== 12 ? now.getFullYear() - 1 : now.getFullYear();
  return {
    season,
    start: new Date(startYear, startMonth - 1, 1),
    end: new Date(startYear, startMonth - 1 + 3, 1),
    badge: SEASON_BADGES[season],
  };
}

export function eventProgress(e: SeasonalEvent, task: EventTask, store: Progress): number {
  const from = e.start.getTime();
  const until = e.end.getTime();
  const v = {
    episodes: () => store.since(from, 'episode', until).length,
    chapters: () => store.since(from, 'chapter', until).length,
    challenges: () => store.since(from, 'challenge', until).length,
    triviaWins: () => store.since(from, 'trivia', until).filter((a) => Number(a.ref) >= TRIVIA_WIN_AT).length,
  }[task.type]();
  return Math.min(v, task.target);
}

export const eventCompleted = (e: SeasonalEvent, store: Progress) =>
  EVENT_TASKS.every((t) => eventProgress(e, t, store) >= t.target);

/** Badges earned from completed seasonal events (last two years). */
export function unlockedBadges(store: Progress): Set<string> {
  const found = new Set<string>();
  let probe = new Date(store.now());
  for (let i = 0; i < 8; i++) {
    const e = currentEvent(probe);
    if (eventCompleted(e, store)) found.add(e.badge);
    probe = new Date(e.start.getTime() - 24 * 3600 * 1000);
  }
  return found;
}

// ── Leaderboard ─────────────────────────────────────────────────────────

export interface Player {
  name: string;
  color: string;
  weeklyXp: number;
  totalXp: number;
  avatar?: string;
  me?: boolean;
}

const OTHERS: Player[] = [
  { name: 'DANTE', color: '#6C757D', weeklyXp: 420, totalXp: 5120, avatar: ART.avatarSaitama },
  { name: 'MIRA', color: '#FF8FAB', weeklyXp: 390, totalXp: 3870 },
  { name: 'SANEE', color: '#495057', weeklyXp: 355, totalXp: 4410, avatar: ART.avatarItachi },
  { name: 'JALY', color: '#7A2CF5', weeklyXp: 300, totalXp: 2980, avatar: ART.avatarEren },
  { name: 'KAITO', color: '#1D70B8', weeklyXp: 260, totalXp: 2210 },
  { name: 'SAM', color: '#1F8A5B', weeklyXp: 215, totalXp: 1750, avatar: ART.avatarIchigo },
  { name: 'LUNA', color: '#B5179E', weeklyXp: 170, totalXp: 1320 },
  { name: 'BDDRO', color: '#D62828', weeklyXp: 120, totalXp: 980 },
  { name: 'HANA', color: '#F4A261', weeklyXp: 80, totalXp: 640 },
  { name: 'ZEKE', color: '#2EC4B6', weeklyXp: 40, totalXp: 310 },
];

/** Sample community players (until the ranking service exists) with the user slotted in by real XP. */
export function leaderboard(weekly: boolean, me: Player): Player[] {
  const score = (p: Player) => (weekly ? p.weeklyXp : p.totalXp);
  return [...OTHERS, { ...me, me: true }].sort((a, b) => (score(b) !== score(a) ? score(b) - score(a) : a.me ? -1 : 1));
}

// ── Trivia ──────────────────────────────────────────────────────────────

export type TriviaKind = 'studio' | 'voiceActor' | 'year' | 'characterShow';

export interface TriviaQuestion {
  kind: TriviaKind;
  /** Title (studio / year questions) or character name. */
  subject: string;
  /** For voice-actor questions: the show the character is from. */
  show?: string;
  options: string[];
  answer: number;
}

/** Small seeded random generator (mulberry32) so tests are repeatable. */
export function seededRandom(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], rnd: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function buildTrivia(anime: AnimeTitle[], count = 5, seed?: number): TriviaQuestion[] {
  const rnd = seededRandom(seed);
  const kinds: TriviaKind[] = ['studio', 'voiceActor', 'year', 'characterShow'];
  const out: TriviaQuestion[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const kind = kinds[Math.floor(rnd() * kinds.length)];
    const a = anime[Math.floor(rnd() * anime.length)];
    const q = question(kind, a, anime, rnd);
    if (q && !out.some((o) => o.kind === q.kind && o.subject === q.subject)) out.push(q);
  }
  return out;
}

function question(kind: TriviaKind, a: AnimeTitle, all: AnimeTitle[], rnd: () => number): TriviaQuestion | null {
  const pick = (pool: Iterable<string>, correct: string) => {
    const distractors = shuffle([...new Set([...pool].filter((p) => p !== correct))], rnd);
    if (distractors.length < 3) return [];
    return shuffle([correct, ...distractors.slice(0, 3)], rnd);
  };
  const make = (subject: string, options: string[], correct: string, show?: string): TriviaQuestion | null =>
    options.length ? { kind, subject, options, answer: options.indexOf(correct), show } : null;

  switch (kind) {
    case 'studio': {
      const mine = new Set(a.studio.split(' · '));
      const pool = all.map((o) => o.studio).filter((s) => !s.split(' · ').some((x) => mine.has(x)));
      return make(a.title, pick(pool, a.studio), a.studio);
    }
    case 'voiceActor': {
      const c = a.cast[Math.floor(rnd() * a.cast.length)];
      const sameRole = new Set(all.flatMap((o) => o.cast.filter((x) => x.character === c.character).map((x) => x.voiceActor)));
      const pool = all.flatMap((o) => o.cast).map((x) => x.voiceActor).filter((v) => !sameRole.has(v));
      return make(c.character, pick(pool, c.voiceActor), c.voiceActor, a.title);
    }
    case 'year': {
      const years = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 6].map((d) => String(a.year + d));
      return make(a.title, pick(years, String(a.year)), String(a.year));
    }
    case 'characterShow': {
      const c = a.cast[Math.floor(rnd() * a.cast.length)];
      const inShows = new Set(all.filter((o) => o.cast.some((x) => x.character === c.character)).map((o) => o.title));
      if (inShows.size > 1) return null;
      return make(c.character, pick(all.map((o) => o.title).filter((t) => !inShows.has(t)), a.title), a.title);
    }
  }
}
