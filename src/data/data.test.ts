import { describe, expect, it } from 'vitest';
import { ANIME, MANGA, animeById } from './catalog';
import { DiscoveryEngine, normalize } from './discovery';
import { Progress, emptyProgress } from './progress';
import { levelFor } from './ranking';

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

describe('progress & levels', () => {
  const monday = new Date(2026, 11, 14, 10).getTime();

  it('remembers what was watched and read', () => {
    const p = new Progress(emptyProgress(), () => {}, () => monday);
    p.saveEpisode('ds-tv', 1, 300, 1440);
    expect(p.continueWatching()).toHaveLength(1);
    p.saveEpisode('ds-tv', 1, 1440, 1440);
    p.markChapterRead('jjk', 1);
    p.markChapterRead('jjk', 1);
    expect(p.chaptersRead()).toBe(1);
    expect(p.watchedUpTo('ds-tv')).toBe(1);
    expect(p.continueWatching()).toHaveLength(0);
  });

  it('computes levels', () => {
    expect(levelFor(0)).toMatchObject({ number: 1, progress: 0, level: { tier: 'rookie' } });
    expect(levelFor(650).level.tier).toBe('challenger');
    expect(levelFor(9999)).toMatchObject({ number: 8, next: undefined, progress: 1 });
  });
});
