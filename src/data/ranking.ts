// The eight levels. XP itself is counted on the server (see src/api/arena.ts).
// Same levels as the mobile app (Mobile app/lib/features/home/data/ranking.dart).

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
