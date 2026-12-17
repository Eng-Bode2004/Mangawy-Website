import { describe, expect, it } from 'vitest';
import { ANIME, MANGA, animeById } from './catalog';
import { DiscoveryEngine, normalize } from './discovery';
import { Progress, emptyProgress, weekStart } from './progress';
import { WEEKLY_CHALLENGES, buildTrivia, challengeProgress, currentEvent, leaderboard, levelFor } from './ranking';

describe('catalog', () => {
  it('matches the mobile app', () => {
    expect(ANIME).toHaveLength(13);
    expect(MANGA).toHaveLength(12);
    expect(new Set(ANIME.map((a) => a.id)).size).toBe(13);
    for (const a of ANIME) expect(a.synopsis.ar).toBeTruthy();
  });
});

describe('discovery', () => {
  const engine = new DiscoveryEngine(ANIME);

  it('finds characters, voice actors and studios, with typos', () => {
    expect(engine.byText('character', 'levi')[0].anime.id).toBe('aot-tv');
    expect(engine.byText('voiceActor', 'Hiroshi Kamiya')[0].reasons[0].text).toContain('Levi');
    expect(engine.byText('studio', 'ufotabel')[0].anime.studio).toBe('ufotable');
  });

  it('folds Arabic letter variants', () => {
    expect(normalize('أنمى')).toBe('انمي');
  });

  it('matches stories and tags', () => {
    expect(engine.byStory('pirates looking for treasure at sea')[0].anime.id).toBe('op-tv');
    const tags = engine.byTags(new Set(['adventure']), new Set(['pirates']));
    expect(tags[0].anime.id).toBe('op-tv');
    expect(engine.byYear(2020, 2030).every((h) => h.anime.year >= 2020)).toBe(true);
    expect(engine.similarTo(animeById('jjk-tv')!).map((h) => h.anime.id)).not.toContain('jjk-tv');
  });
});

describe('progress & ranking', () => {
  const monday = new Date(2026, 11, 14, 10).getTime(); // Mon 14 Dec 2026

  it('gives XP once per finished episode and chapter', () => {
    const p = new Progress(emptyProgress(), () => {}, () => monday);
    p.saveEpisode('ds-tv', 1, 300, 1440);
    expect(p.continueWatching()).toHaveLength(1);
    p.saveEpisode('ds-tv', 1, 1440, 1440);
    p.saveEpisode('ds-tv', 1, 1440, 1440);
    p.markChapterRead('jjk', 1);
    p.markChapterRead('jjk', 1);
    expect(p.xp()).toBe(15);
    expect(p.watchedUpTo('ds-tv')).toBe(1);
    expect(p.continueWatching()).toHaveLength(0);
  });

  it('computes levels, weeks, challenges and events', () => {
    expect(levelFor(0).level.tier).toBe('rookie');
    expect(levelFor(650).level.tier).toBe('challenger');
    expect(weekStart(new Date(2026, 11, 17)).getDate()).toBe(14);
    expect(currentEvent(new Date(2026, 0, 10)).season).toBe('winter');
    expect(currentEvent(new Date(2026, 0, 10)).start.getFullYear()).toBe(2025);
    const p = new Progress(emptyProgress(), () => {}, () => monday);
    for (let e = 1; e <= 6; e++) p.saveEpisode('ds-tv', e, 1440, 1440);
    expect(challengeProgress(WEEKLY_CHALLENGES[0], p, ANIME)).toBe(5);
    expect(challengeProgress(WEEKLY_CHALLENGES[1], p, ANIME)).toBe(1);
  });

  it('builds correct trivia and ranks the user', () => {
    const qs = buildTrivia(ANIME, 5, 42);
    expect(qs).toHaveLength(5);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
    }
    const board = leaderboard(true, { name: 'ME', color: '#fff', weeklyXp: 1000, totalXp: 0 });
    expect(board[0].me).toBe(true);
  });
});
