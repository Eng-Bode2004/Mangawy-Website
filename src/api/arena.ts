// The Arena on the Mangawy server: XP, quests, leaderboards, trivia and duels.
import type { Person } from './community';
import { live } from './live';

export type SeasonName = 'winter' | 'spring' | 'summer' | 'autumn';
export type Mode = 'CLASSIC' | 'DAILY' | 'SURVIVAL';
export const TOPICS = ['mixed', 'characters', 'pictures', 'facts'] as const;
export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Topic = (typeof TOPICS)[number];
export type Level = (typeof LEVELS)[number];
export type Help = 'fifty' | 'time' | 'swap';
export interface Worn {
  id: string;
  emoji: string;
}
export interface DuelCount {
  won: number;
  lost: number;
  draws: number;
}
export interface Quest {
  id: string;
  value: number;
  target: number;
  xp: number;
  claimed: boolean;
}
export interface Badge {
  id: string;
  emoji: string;
  value: number;
  target: number;
  earned: boolean;
}
export interface XpEntry {
  kind: 'EPISODE' | 'TRIVIA' | 'DUEL' | 'QUEST' | 'SEASON';
  xp: number;
  at: string;
  quest: string | null;
  questTarget: number | null;
  anime: { id: string; title: string; episode: number | null } | null;
  other: string | null;
}
export interface ArenaMe {
  xp: number;
  weekXp: number;
  seasonXp: number;
  streak: { current: number; best: number; today: boolean };
  daily: { endsAt: string; items: Quest[]; bonus: Quest; canSwap: boolean };
  weekly: { endsAt: string; items: Quest[]; bonus: Quest };
  season: { name: SeasonName; badge: string; startsAt: string; endsAt: string; xp: number; claimed: boolean; tasks: { id: string; value: number; target: number }[] };
  badges: Badge[];
  /** The one shown beside the player's name. */
  badge: Worn | null;
  stats: PlayerStats;
  trivia: {
    open: boolean;
    xpRoundsLeft: number;
    resetsAt: string;
    daily: { total: number; started: boolean; finished: boolean; correct: number; points: number };
    survival: { best: number; bestThisWeek: number };
  };
  /** The last twelve weeks. Days without anything are left out. */
  activity: { from: string; today: string; days: { day: string; n: number }[] };
  duelsWaiting: number;
  recent: XpEntry[];
  hidden: boolean;
  rules: { episode: number; movie: number; triviaCorrect: number; triviaPerfect: number; duelWin: number; duelDraw: number; duelLoss: number; daily: { episodes: number; rounds: number; duels: number } };
}

export interface PlayerStats {
  episodes: number;
  movies: number;
  triviaWins: number;
  right: number;
  survival: number;
  dailies: number;
  duels: DuelCount;
}
export interface PlayerCard extends Person {
  me: boolean;
  online: boolean;
  xp: number;
  weekXp: number;
  streak: { current: number; best: number };
  badge: Worn | null;
  badges: Worn[];
  stats: PlayerStats;
  /** My duels against them. */
  versus: DuelCount;
}

export type Span = 'week' | 'season' | 'all';
export interface RankedPlayer extends Person {
  rank: number;
  xp: number;
  totalXp: number;
  online: boolean;
  me: boolean;
  badge: string | null;
}
export interface RankedGroup {
  rank: number;
  id: string;
  name: string;
  emoji: string;
  photo: string | null;
  members: number;
  xp: number;
  mine: boolean;
  best: string[];
}
export interface GroupBoard {
  items: RankedGroup[];
  endsAt: string;
}
export interface TriviaBoard {
  items: (Person & { rank: number; correct: number; points: number; me: boolean })[];
  players: number;
  endsAt: string;
}
export interface Board {
  items: RankedPlayer[];
  me: RankedPlayer | null;
  players: number;
  champions: { rank: number; name: string; xp: number }[];
  endsAt: string | null;
}

export interface Question {
  kind: 'studio' | 'voiceActor' | 'year' | 'characterShow' | 'cover' | 'characterName' | 'oldest' | 'episodes';
  /** Empty when it would give the answer away. */
  subject: string;
  show: string | null;
  options: string[];
  imageUrl: string | null;
}
export interface Round {
  id: string;
  duelId: string | null;
  mode: Mode;
  topic: Topic;
  level: Level;
  total: number;
  seconds: number;
  /** The question being asked, or the next one. */
  index: number;
  question: Question | null;
  msLeft: number | null;
  /** Survival: mistakes still allowed. */
  lives: number | null;
  /** Options taken away by 50:50. */
  hidden: number[];
  /** Which helps are left. null: none in this kind of round. */
  helps: Record<Help, boolean> | null;
  /** Right answers in a row. */
  combo: number;
  answers: { choice: number | null; correct: boolean; points: number; answer: number }[];
  correct: number;
  points: number;
  finished: boolean;
  /** After the last answer. */
  xp?: number;
  review: (Question & { animeId: string | null })[] | null;
}

export interface Duel {
  id: string;
  state: 'OPEN' | 'ACTIVE' | 'FINISHED' | 'EXPIRED' | 'CANCELLED';
  kind: 'RANDOM' | 'LINK' | 'DIRECT';
  topic: Topic;
  joined: boolean;
  createdByMe: boolean;
  other: Person | null;
  otherOnline: boolean;
  myTurn: boolean;
  started: boolean;
  me: { points: number; correct: number } | null;
  them: { points: number; correct: number } | null;
  theyPlayed: boolean;
  outcome: 'won' | 'lost' | 'draw' | null;
  xp: number;
  createdAt: string;
  expiresAt: string;
}

const duel = (id: string) => `/arena/duels/${encodeURIComponent(id)}`;

export const arenaApi = {
  me: () => live.request<ArenaMe>('GET', '/arena/me'),
  setHidden: (hidden: boolean) => live.request('PATCH', '/arena/me', { hidden }),
  wearBadge: (badge: string | null) => live.request('PATCH', '/arena/me', { badge }),
  player: (id: string) => live.request<PlayerCard>('GET', `/arena/players/${encodeURIComponent(id)}`),
  claimAll: () => live.request<{ xp: number; count: number }>('POST', '/arena/quests/claim-all', {}),
  swapQuest: (quest: string) => live.request('POST', `/arena/quests/${quest}/swap`, {}),
  claim: (quest: string) => live.request<{ xp: number }>('POST', `/arena/quests/${quest}/claim`, {}),
  board: (span: Span, group: 'everyone' | 'groups') => live.request<Board>('GET', `/arena/leaderboard?span=${span}&group=${group}`),

  groupBoard: (span: 'week' | 'season') => live.request<GroupBoard>('GET', `/arena/groups?span=${span}`),

  startTrivia: (want: { mode?: Mode; topic?: Topic; level?: Level } = {}) => live.request<Round>('POST', '/arena/trivia', want),
  triviaBoard: (mode: 'DAILY' | 'SURVIVAL') => live.request<TriviaBoard>('GET', `/arena/trivia/board?mode=${mode}`),
  help: (roundId: string, kind: Help) => live.request<Round>('POST', `/arena/rounds/${roundId}/help`, { kind }),
  question: (roundId: string) => live.request<Round>('POST', `/arena/rounds/${roundId}/question`, {}),
  answer: (roundId: string, index: number, choice: number | null) => live.request<Round>('POST', `/arena/rounds/${roundId}/answer`, { index, choice }),

  duels: async () => (await live.request<{ items: Duel[] }>('GET', '/arena/duels')).items,
  duel: (id: string) => live.request<Duel>('GET', duel(id)),
  findOpponent: () => live.request<Duel>('POST', '/arena/duels/find', {}),
  linkDuel: (topic?: Topic) => live.request<Duel>('POST', '/arena/duels/link', { topic }),
  challenge: (userId: string, topic?: Topic) => live.request<Duel>('POST', '/arena/duels/challenge', { userId, topic }),
  accept: (id: string) => live.request<Duel>('POST', `${duel(id)}/accept`, {}),
  decline: (id: string) => live.request('POST', `${duel(id)}/decline`, {}),
  play: (id: string) => live.request<Round>('POST', `${duel(id)}/play`, {}),
};
