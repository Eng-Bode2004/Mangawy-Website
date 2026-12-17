// Advanced Discovery: search by title, character, voice actor, studio,
// genres & themes, year, story description and key-art colours.
// Same behaviour as the mobile app (Mobile app/lib/features/home/data/discovery.dart).

import type { AnimeTitle, Genre, StoryTheme } from './catalog';

export type DiscoveryMode = 'title' | 'character' | 'voiceActor' | 'studio' | 'genreTheme' | 'year' | 'visual' | 'story';
export const DISCOVERY_MODES: DiscoveryMode[] = ['title', 'character', 'voiceActor', 'studio', 'genreTheme', 'year', 'visual', 'story'];

export type MatchKind = 'title' | 'character' | 'voiceActor' | 'studio' | 'genre' | 'theme' | 'year' | 'colors' | 'story';

/** Why a title matched, for the result card ("Character: Levi"). */
export interface MatchReason {
  kind: MatchKind;
  text?: string;
  genre?: Genre;
  theme?: StoryTheme;
}

export interface DiscoveryHit {
  anime: AnimeTitle;
  /** 0..1, higher is better. */
  score: number;
  reasons: MatchReason[];
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** A colour and how much of the picture it covers (weights sum to 1). */
export interface WeightedColor {
  color: RGB;
  weight: number;
}

export const hexToRgb = (hex: string): RGB => {
  const n = parseInt(hex.replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};

// ── Text helpers ────────────────────────────────────────────────────────

const LATIN: Record<string, string> = {
  ō: 'o', ū: 'u', ā: 'a', ī: 'i', é: 'e', è: 'e', ê: 'e', á: 'a', à: 'a', ó: 'o', í: 'i', ú: 'u', ñ: 'n', ç: 'c', ï: 'i', ü: 'u', ö: 'o',
};

/** Lowercase, Latin accents and Arabic diacritics / letter variants folded. */
export function normalize(s: string): string {
  let t = s.toLowerCase().trim();
  for (const [k, v] of Object.entries(LATIN)) t = t.split(k).join(v);
  t = t
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
  return t.replace(/\s+/g, ' ');
}

const WORD_SPLIT = /[^a-z0-9؀-ۿ]+/;

export function tokens(s: string): string[] {
  return normalize(s)
    .split(WORD_SPLIT)
    .filter((w) => w.length >= 2)
    .map((w) => (w.length > 4 && w.startsWith('ال') ? w.slice(2) : w));
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    // Swapped neighbours ("ufotabel") count as one typo.
    if (a.length === b.length && i + 1 < a.length && a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2;
      j += 2;
      continue;
    }
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** 1 = exact, 0.95 = a whole word, 0.85 = a word starts with it, 0.7 = contains / one typo. */
export function textScore(normalizedQuery: string, value: string): number {
  const v = normalize(value);
  if (v === normalizedQuery) return 1;
  const words = v.split(WORD_SPLIT);
  if (words.includes(normalizedQuery)) return 0.95;
  if (words.some((w) => w.startsWith(normalizedQuery)) || v.startsWith(normalizedQuery)) return 0.85;
  if (normalizedQuery.length >= 3 && v.includes(normalizedQuery)) return 0.7;
  const q = normalizedQuery.split(' ');
  if (q.length === 1 && q[0].length >= 4 && words.some((w) => editDistanceAtMostOne(w, q[0]))) return 0.7;
  return 0;
}

const sameWord = (a: string, b: string) => {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  return a.startsWith(b) || b.startsWith(a) || (a.length >= 5 && editDistanceAtMostOne(a, b));
};

// ── Colours ─────────────────────────────────────────────────────────────

/** "Redmean" perceptual RGB distance, 0..~765. */
export function colorDistance(a: RGB, b: RGB): number {
  const rm = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/** 0..1: how close two palettes are, both ways round. */
export function paletteSimilarity(query: WeightedColor[], palette: string[]): number {
  if (!query.length || !palette.length) return 0;
  const p = palette.map(hexToRgb);
  const close = (a: RGB, b: RGB) => Math.max(0, 1 - colorDistance(a, b) / 260);
  let forward = 0;
  for (const q of query) forward += q.weight * Math.max(...p.map((c) => close(q.color, c)));
  let backward = 0;
  for (const c of p) backward += Math.max(...query.map((q) => close(q.color, c))) / p.length;
  return (forward + backward) / 2;
}

/** Buckets RGBA pixels and keeps the biggest buckets. */
export function paletteOfPixels(rgba: Uint8ClampedArray | Uint8Array, maxColors = 5): WeightedColor[] {
  const sums = new Map<number, number[]>();
  let total = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const s = sums.get(key) ?? [0, 0, 0, 0];
    s[0] += r;
    s[1] += g;
    s[2] += b;
    s[3]++;
    sums.set(key, s);
    total++;
  }
  if (!total) return [];
  const kept = [...sums.values()].sort((a, b) => b[3] - a[3]).slice(0, maxColors);
  const keptTotal = kept.reduce((s, v) => s + v[3], 0);
  return kept.map((s) => ({
    color: { r: Math.round(s[0] / s[3]), g: Math.round(s[1] / s[3]), b: Math.round(s[2] / s[3]) },
    weight: s[3] / keptTotal,
  }));
}

/** Decodes an image file small (in the browser) and returns its main colours. */
export async function paletteOfFile(file: Blob, maxColors = 5): Promise<WeightedColor[]> {
  const bitmap = await createImageBitmap(file);
  const w = 40;
  const h = Math.max(1, Math.round((bitmap.height / bitmap.width) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(bitmap, 0, 0, w, h);
  return paletteOfPixels(ctx.getImageData(0, 0, w, h).data, maxColors);
}

// ── Keyword lists for story search ─────────────────────────────────────

const STOP_WORDS = new Set([
  'the', 'and', 'with', 'who', 'about', 'that', 'his', 'her', 'their', 'from', 'into', 'for', 'show', 'anime', 'story',
  'want', 'where', 'has', 'have', 'are', 'was', 'one', 'some', 'like', 'very',
  'اللي', 'في', 'من', 'على', 'عن', 'مع', 'او', 'انمي', 'قصه', 'عايز', 'بيحكي', 'واحد', 'كان', 'هو', 'هي',
]);

const THEME_WORDS: Record<StoryTheme, string[]> = {
  friendship: ['friend', 'friends', 'friendship', 'team', 'crew', 'صحاب', 'صديق', 'اصدقاء', 'صداقه', 'فريق'],
  family: ['family', 'sister', 'brother', 'father', 'mother', 'parents', 'عيله', 'عائله', 'اخت', 'اخ', 'ابو', 'ام'],
  revenge: ['revenge', 'avenge', 'vengeance', 'انتقام', 'ينتقم', 'تار'],
  school: ['school', 'student', 'class', 'academy', 'high', 'مدرسه', 'طالب', 'طلاب', 'فصل'],
  survival: ['survival', 'survive', 'walls', 'giants', 'titans', 'بقاء', 'نجاه', 'عمالقه', 'اسوار'],
  supernatural: ['ghost', 'spirit', 'psychic', 'supernatural', 'powers', 'روح', 'ارواح', 'خارق', 'قوه'],
  demons: ['demon', 'demons', 'vampire', 'monster', 'monsters', 'شيطان', 'شياطين', 'وحوش', 'مصاص'],
  curses: ['curse', 'cursed', 'curses', 'sorcerer', 'لعنه', 'لعنات', 'ملعون', 'ساحر'],
  pirates: ['pirate', 'pirates', 'sea', 'ship', 'treasure', 'ocean', 'قرصان', 'قراصنه', 'بحر', 'كنز', 'سفينه'],
  magic: ['magic', 'mage', 'wizard', 'elf', 'spell', 'سحر', 'ساحره', 'تعويذه'],
  ninja: ['ninja', 'shinobi', 'village', 'نينجا', 'قريه'],
  spies: ['spy', 'spies', 'agent', 'mission', 'assassin', 'جاسوس', 'مهمه', 'قاتله'],
  journey: ['journey', 'travel', 'adventure', 'quest', 'رحله', 'سفر', 'مغامره'],
  comingOfAge: ['growing', 'grow', 'teen', 'teenager', 'youth', 'مراهق', 'يكبر', 'شباب'],
  war: ['war', 'battle', 'army', 'soldier', 'military', 'حرب', 'معركه', 'جيش'],
};

const GENRE_WORDS: Record<Genre, string[]> = {
  action: ['action', 'fight', 'fights', 'fighting', 'battle', 'اكشن', 'قتال', 'خناقه'],
  adventure: ['adventure', 'explore', 'مغامره', 'استكشاف'],
  drama: ['drama', 'sad', 'emotional', 'cry', 'دراما', 'حزين'],
  comedy: ['comedy', 'funny', 'laugh', 'كوميدي', 'مضحك', 'ضحك'],
  fantasy: ['fantasy', 'magic', 'dragon', 'فانتازيا', 'خيال'],
  mystery: ['mystery', 'secret', 'secrets', 'غموض', 'سر', 'اسرار'],
  romance: ['romance', 'love', 'رومانسي', 'حب', 'بيحبوا'],
};

// ── Engine ──────────────────────────────────────────────────────────────

const sorted = (hits: DiscoveryHit[]) =>
  hits.sort((a, b) => (b.score !== a.score ? b.score - a.score : b.anime.views - a.anime.views));

export class DiscoveryEngine {
  constructor(readonly anime: AnimeTitle[]) {}

  byText(mode: 'title' | 'character' | 'voiceActor' | 'studio', query: string): DiscoveryHit[] {
    const q = normalize(query);
    if (!q) return [];
    const hits: DiscoveryHit[] = [];
    for (const a of this.anime) {
      let best = 0;
      const reasons: MatchReason[] = [];
      const consider = (value: string, kind: MatchKind, shown?: string) => {
        const s = textScore(q, value);
        if (s <= 0) return;
        reasons.push({ kind, text: shown ?? value });
        best = Math.max(best, s);
      };
      if (mode === 'title') consider(a.title, 'title');
      if (mode === 'character') for (const c of a.cast) consider(c.character, 'character', `${c.character} · ${c.voiceActor}`);
      if (mode === 'voiceActor') for (const c of a.cast) consider(c.voiceActor, 'voiceActor', `${c.voiceActor} → ${c.character}`);
      if (mode === 'studio') consider(a.studio, 'studio');
      if (best > 0) hits.push({ anime: a, score: best, reasons });
    }
    return sorted(hits);
  }

  /** Every name a text mode knows, for autocomplete chips. */
  suggestions(mode: DiscoveryMode): string[] {
    const set = new Set<string>();
    for (const a of this.anime) {
      if (mode === 'title') set.add(a.title);
      if (mode === 'character') a.cast.forEach((c) => set.add(c.character));
      if (mode === 'voiceActor') a.cast.forEach((c) => set.add(c.voiceActor));
      if (mode === 'studio') a.studio.split(' · ').forEach((s) => set.add(s));
    }
    return [...set].sort();
  }

  /** Titles sharing the most of the chosen genres and themes. */
  byTags(genres: Set<Genre>, themes: Set<StoryTheme>): DiscoveryHit[] {
    const wanted = genres.size + themes.size;
    if (!wanted) return [];
    const hits: DiscoveryHit[] = [];
    for (const a of this.anime) {
      const reasons: MatchReason[] = [
        ...[...genres].filter((g) => a.genres.includes(g)).map((g): MatchReason => ({ kind: 'genre', genre: g })),
        ...[...themes].filter((t) => a.themes.includes(t)).map((t): MatchReason => ({ kind: 'theme', theme: t })),
      ];
      if (reasons.length) hits.push({ anime: a, score: reasons.length / wanted, reasons });
    }
    return sorted(hits);
  }

  yearRange(): [number, number] {
    const years = this.anime.map((a) => a.year);
    return [Math.min(...years), Math.max(...years)];
  }

  byYear(from: number, to: number): DiscoveryHit[] {
    return this.anime
      .filter((a) => a.year >= from && a.year <= to)
      .map((a): DiscoveryHit => ({ anime: a, score: 1, reasons: [{ kind: 'year', text: String(a.year) }] }))
      .sort((x, y) => y.anime.year - x.anime.year);
  }

  /** Ranks titles by how well `description` fits their synopsis, themes, genres and characters. */
  byStory(description: string): DiscoveryHit[] {
    const words = new Set(tokens(description).filter((w) => !STOP_WORDS.has(w)));
    if (!words.size) return [];
    const hits: DiscoveryHit[] = [];
    for (const a of this.anime) {
      let score = 0;
      const reasons: MatchReason[] = [];
      const synopsis = new Set(Object.values(a.synopsis).flatMap(tokens));
      const names = new Set(a.cast.flatMap((c) => tokens(c.character)));
      const any = (keys: string[]) => keys.some((k) => [...words].some((w) => sameWord(w, k)));
      for (const t of a.themes) {
        if (any(THEME_WORDS[t])) {
          score += 2;
          reasons.push({ kind: 'theme', theme: t });
        }
      }
      for (const g of a.genres) {
        if (any(GENRE_WORDS[g])) {
          score += 1.5;
          reasons.push({ kind: 'genre', genre: g });
        }
      }
      for (const w of words) {
        if ([...synopsis].some((s) => sameWord(w, s))) score += 1;
        if ([...names].some((s) => sameWord(w, s))) {
          score += 2;
          reasons.push({ kind: 'character', text: w });
        }
      }
      if (score > 0) hits.push({ anime: a, score, reasons: reasons.length ? reasons : [{ kind: 'story' }] });
    }
    if (!hits.length) return hits;
    const top = Math.max(...hits.map((h) => h.score));
    return sorted(hits.map((h) => ({ ...h, score: h.score / top })));
  }

  /** Titles whose key-art colours look like `colors`. */
  byColors(colors: WeightedColor[], excludeId?: string): DiscoveryHit[] {
    if (!colors.length) return [];
    const hits = this.anime
      .filter((a) => a.id !== excludeId)
      .map((a): DiscoveryHit => ({ anime: a, score: paletteSimilarity(colors, a.palette), reasons: [{ kind: 'colors' }] }));
    return sorted(hits).filter((h) => h.score > 0.25);
  }

  /** "More like this": colours, genres and themes together. */
  similarTo(source: AnimeTitle, limit = 6): DiscoveryHit[] {
    const colors = source.palette.map((c) => ({ color: hexToRgb(c), weight: 1 / source.palette.length }));
    const hits = this.anime
      .filter((a) => a.id !== source.id)
      .map((a): DiscoveryHit => {
        const shared: MatchReason[] = [
          ...source.genres.filter((g) => a.genres.includes(g)).map((g): MatchReason => ({ kind: 'genre', genre: g })),
          ...source.themes.filter((t) => a.themes.includes(t)).map((t): MatchReason => ({ kind: 'theme', theme: t })),
        ];
        const tagScore = shared.length / (source.genres.length + source.themes.length);
        return { anime: a, score: 0.6 * tagScore + 0.4 * paletteSimilarity(colors, a.palette), reasons: shared };
      });
    return sorted(hits).slice(0, limit);
  }
}
