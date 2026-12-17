// Turns the landing-page video into the scroll-scrubbed film.
//
//   npm run frames                              (uses the default video below)
//   npm run frames -- "path/to/video.mp4"       (any other video)
//
// Output:
//   public/scenes/frame-0001.webp …   one WebP per frame, painted on a <canvas>
//   public/media/hero.mp4             muted loop for people who prefer reduced motion
//   public/media/hero-poster.webp     first frame, shown while frames load
//   src/data/film.json                frame count, read by the landing page
//
// Scrubbing a <video> by setting currentTime tears and stutters (worst when
// scrolling backwards), so like the Dashly hero the film is pre-rendered to
// still frames and drawn on a canvas.
//
// CUT lists the seconds that are dropped from the source. The default video is
// a third-party promo, so its calendar, title card, logo and web address are
// removed: Mangawy's landing page must not show another brand.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2] ?? path.resolve(root, '../Assets/Website/Loopvember26 (Official Promo).mp4');

const FPS = 12; // frames per second kept from the source
const WIDTH = 960; // frame width in px
const QUALITY = 72; // WebP quality
const CUT = process.argv[2] ? [] : [[2.2, 3.8], [7.35, 9.0], [15.75, 16.5], [17.25, 17.65], [19.8, 20.6]];

const keep = CUT.length ? `select='not(${CUT.map(([a, b]) => `between(t,${a},${b})`).join('+')})',setpts=N/FRAME_RATE/TB,` : '';
const scenes = path.join(root, 'public/scenes');
const media = path.join(root, 'public/media');

rmSync(scenes, { recursive: true, force: true });
mkdirSync(scenes, { recursive: true });
mkdirSync(media, { recursive: true });

const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

console.log(`Extracting frames from ${source}`);
ff(['-i', source, '-vf', `${keep}fps=${FPS},scale=${WIDTH}:-2`, '-an', '-c:v', 'libwebp', '-quality', String(QUALITY),
  '-compression_level', '6', '-preset', 'picture', '-start_number', '1', path.join(scenes, 'frame-%04d.webp')]);

console.log('Encoding the reduced-motion loop');
ff(['-i', source, '-vf', `${keep}fps=24,scale=${WIDTH}:-2`, '-an', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(media, 'hero.mp4')]);

ff(['-i', path.join(scenes, 'frame-0001.webp'), path.join(media, 'hero-poster.webp')]);

const frames = readdirSync(scenes).filter((f) => f.endsWith('.webp')).length;
writeFileSync(path.join(root, 'src/data/film.json'), JSON.stringify({ frames, fps: FPS }, null, 2) + '\n');
console.log(`Done: ${frames} frames`);
