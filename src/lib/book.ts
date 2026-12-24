// How a chapter's pages lie in an open book.
import type { ChapterPage } from '@/api/manga';

/** What lies on one side: a whole page, or one half of a wide drawing that covers both sides. */
export type Half = { page: number; part: 'whole' | 'left' | 'right' } | null;
export interface Spread {
  left: Half;
  right: Half;
  /** The pages on view, as positions in the chapter. */
  pages: number[];
}
type Size = Pick<ChapterPage, 'width' | 'height'>;

export const isWide = (p: Size) => p.width > p.height;

/**
 * The openings of the book. The side a page is turned from holds the later
 * page: the right one in an English book, the left one in a Japanese or Arabic book.
 */
export function openings(pages: Size[], two: boolean, rtl: boolean): Spread[] {
  const spread = (first: Half, later: Half, on: number[]): Spread => (rtl ? { right: first, left: later, pages: on } : { left: first, right: later, pages: on });
  const whole = (page: number): Half => ({ page, part: 'whole' });
  // One page at a time: it always lies on the side it is turned from.
  if (!two) return pages.map((_, i) => spread(null, whole(i), [i]));
  const out: Spread[] = [];
  for (let i = 0; i < pages.length; ) {
    if (isWide(pages[i]!)) {
      out.push({ left: { page: i, part: 'left' }, right: { page: i, part: 'right' }, pages: [i] });
      i++;
    } else if (i === 0) {
      out.push(spread(null, whole(0), [0])); // The cover, alone.
      i++;
    } else if (i + 1 < pages.length && !isWide(pages[i + 1]!)) {
      out.push(spread(whole(i), whole(i + 1), [i, i + 1]));
      i += 2;
    } else {
      out.push(spread(whole(i), null, [i]));
      i++;
    }
  }
  return out;
}

export const openingOf = (spreads: Spread[], page: number) => Math.max(0, spreads.findIndex((s) => s.pages.includes(page)));

const middle = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? 1.4;
/** Height for each 1 of width of the book's paper: that of its usual page. */
export const paperShape = (pages: Size[], two: boolean) => middle(pages.map((p) => (p.height / p.width) * (two && isWide(p) ? 2 : 1)));
/** Webtoons: long pictures, made to be scrolled. */
export const isWebtoon = (pages: Size[]) => middle(pages.map((p) => p.height / p.width)) >= 1.85;
