import { describe, expect, test } from 'vitest';
import { arenaTexts } from '@/i18n/arena';
import { calendarDays } from './arena';

describe('the activity calendar', () => {
  test('has every day up to today, with nothing as zero', () => {
    const days = calendarDays({ from: '2026-10-05', today: '2026-12-22', days: [{ day: '2026-10-05', n: 2 }, { day: '2026-12-22', n: 5 }] });
    expect(days).toHaveLength(79);
    expect(days[0]).toEqual({ day: '2026-10-05', n: 2 });
    expect(days[1]).toEqual({ day: '2026-10-06', n: 0 });
    expect(days.at(-1)).toEqual({ day: '2026-12-22', n: 5 });
  });
});

describe('Arena texts', () => {
  // These are looked up by an id from the server, so the compiler cannot notice a missing one.
  test.each(['quests.names', 'badges.names', 'errors'])('%s: the same ids in both languages', (path) => {
    const at = (o: object) => Object.keys(path.split('.').reduce((x, k) => (x as Record<string, object>)[k]!, o)).sort();
    expect(at(arenaTexts.ar)).toEqual(at(arenaTexts.en));
  });
  test('every quest and badge the server can send has a name', () => {
    const quests = 'daily-episode daily-episodes daily-series daily-challenge daily-trivia daily-survival daily-duel daily-right daily-win weekly-episodes weekly-new-series weekly-days weekly-movie weekly-trivia weekly-duels weekly-challenge weekly-survival weekly-right weekly-perfect daily-bonus weekly-bonus season-episodes season-trivia season-duels season-quests';
    const badges = 'first-episode episodes-10 episodes-50 episodes-200 movies-5 trivia-perfect trivia-hard trivia-25 right-100 right-1000 daily-7 daily-30 survival-10 survival-25 duel-1 duel-10 duel-50 streak-7 streak-30';
    expect(quests.split(' ').filter((q) => !arenaTexts.en.quests.names[q]?.('3'))).toEqual([]);
    expect(badges.split(' ').filter((b) => !arenaTexts.en.badges.names[b])).toEqual([]);
  });
});
