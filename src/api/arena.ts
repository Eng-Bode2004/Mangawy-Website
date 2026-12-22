// The Arena on the Mangawy server: XP, quests, leaderboards, trivia and duels.
import type { Person } from './community';
import { live } from './live';

export type SeasonName = 'winter' | 'spring' | 'summer' | 'autumn';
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
  anime: { id: string; title: string; episode: number | null } | null;
  other: string | null;
}
export interface ArenaMe {
  xp: number;
  weekXp: number;
  seasonXp: number;
  streak: { current: number; best: number; today: boolean };
  daily: { endsAt: string; items: Quest[] };
  weekly: { endsAt: string; items: Quest[] };
  season: { name: SeasonName; badge: string; startsAt: string; endsAt: string; xp: number; claimed: boolean; tasks: { id: string; value: number; target: number }[] };
  badges: Badge[];
  stats: { episodes: number; movies: number; triviaWins: number; duels: { won: number; lost: number; draws: number } };
  trivia: { open: boolean; xpRoundsLeft: number; resetsAt: string };
  duelsWaiting: number;
  recent: XpEntry[];
  hidden: boolean;
  rules: { episode: number; movie: number; triviaCorrect: number; triviaPerfect: number; duelWin: number; duelDraw: number; duelLoss: number; daily: { episodes: number; rounds: number; duels: number } };
}

export type Span = 'week' | 'season' | 'all';
export interface RankedPlayer extends Person {
  rank: number;
  xp: number;
  totalXp: number;
  online: boolean;
  me: boolean;
}
export interface Board {
  items: RankedPlayer[];
  me: RankedPlayer | null;
  players: number;
  champions: { rank: number; name: string; xp: number }[];
  endsAt: string | null;
}

export interface Question {
  kind: 'studio' | 'voiceActor' | 'year' | 'characterShow';
  subject: string;
  show: string | null;
  options: string[];
  imageUrl: string | null;
}
export interface Round {
  id: string;
  duelId: string | null;
  total: number;
  seconds: number;
  /** The question being asked, or the next one. */
  index: number;
  question: Question | null;
  msLeft: number | null;
  answers: { choice: number | null; correct: boolean; points: number; answer: number }[];
  correct: number;
  points: number;
  finished: boolean;
  /** After the last answer. */
  xp?: number;
}

export interface Duel {
  id: string;
  state: 'OPEN' | 'ACTIVE' | 'FINISHED' | 'EXPIRED' | 'CANCELLED';
  kind: 'RANDOM' | 'LINK' | 'DIRECT';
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
  claim: (quest: string) => live.request<{ xp: number }>('POST', `/arena/quests/${quest}/claim`, {}),
  board: (span: Span, group: 'everyone' | 'groups') => live.request<Board>('GET', `/arena/leaderboard?span=${span}&group=${group}`),

  startTrivia: () => live.request<Round>('POST', '/arena/trivia', {}),
  question: (roundId: string) => live.request<Round>('POST', `/arena/rounds/${roundId}/question`, {}),
  answer: (roundId: string, index: number, choice: number | null) => live.request<Round>('POST', `/arena/rounds/${roundId}/answer`, { index, choice }),

  duels: async () => (await live.request<{ items: Duel[] }>('GET', '/arena/duels')).items,
  duel: (id: string) => live.request<Duel>('GET', duel(id)),
  findOpponent: () => live.request<Duel>('POST', '/arena/duels/find', {}),
  linkDuel: () => live.request<Duel>('POST', '/arena/duels/link', {}),
  challenge: (userId: string) => live.request<Duel>('POST', '/arena/duels/challenge', { userId }),
  accept: (id: string) => live.request<Duel>('POST', `${duel(id)}/accept`, {}),
  decline: (id: string) => live.request('POST', `${duel(id)}/decline`, {}),
  play: (id: string) => live.request<Round>('POST', `${duel(id)}/play`, {}),
};
