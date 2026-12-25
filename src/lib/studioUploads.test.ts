import { describe, expect, it } from 'vitest';
import { episodeNumberOf, planEpisodes, subtitleLanguage } from './studioUploads';

const f = (name: string) => new File(['x'], name);

describe('studio uploads', () => {
  it('reads the episode number from file names', () => {
    const names: [string, number | null][] = [
      ['Neon Cairo S02E05.mkv', 5],
      ['[Group] Neon Cairo - 07 [1080p].mkv', 7],
      ['Neon Cairo - 08 1080p x264.mp4', 8],
      ['نيون القاهرة الحلقة 12.mp4', 12],
      ['حلقة ٣.mp4', 3],
      ['Episode 4 - The Bridge.mp4', 4],
      ['01.mp4', 1],
      ['03 The end.mp4', 3],
      ['ep_10_final.mov', 10],
      ['Neon Cairo 2026.mp4', null],
      ['trailer.mp4', null],
    ];
    for (const [name, n] of names) expect([name, episodeNumberOf(name)]).toEqual([name, n]);
  });

  it('turns dropped files into episodes, keeping the ones that have a video', () => {
    const files = [f('Show 10.mp4'), f('Show 2.mp4'), f('Show 2.ar.srt'), f('Show 2 [English].ass'), f('Show 1.mp4'), f('bonus.mp4'), f('cover.png')];
    const { plan, has, ignored } = planEpisodes(files, [{ number: 1, video: 'READY' }, { number: 2, video: 'MISSING_VIDEO' }]);
    expect(plan.map((p) => [p.number, p.file.name, p.subtitles.length])).toEqual([[2, 'Show 2.mp4', 2], [3, 'bonus.mp4', 0], [10, 'Show 10.mp4', 0]]);
    expect(has).toEqual(['Show 1.mp4']);
    expect(ignored).toEqual(['cover.png']);
  });

  it('knows a subtitle’s language, Arabic when the name does not say', () => {
    expect(['05.ar.srt', '05 [English].ass', '05_jpn.vtt', 'Show 05.srt'].map(subtitleLanguage)).toEqual(['ar', 'en', 'ja', 'ar']);
  });
});
