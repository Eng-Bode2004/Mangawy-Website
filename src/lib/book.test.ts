import { describe, expect, test } from 'vitest';
import { isWebtoon, openingOf, openings, paperShape } from './book';

const tall = { width: 1600, height: 2264 };
const wide = { width: 2400, height: 1698 };
const strip = { width: 1200, height: 2571 };
const show = (s: ReturnType<typeof openings>) => s.map((x) => [x.left, x.right].map((h) => (h ? `${h.page}${h.part === 'whole' ? '' : h.part[0]}` : '-')).join(' '));

describe('the openings of a book', () => {
  test('one page at a time lies on the side it is turned from', () => {
    expect(show(openings([tall, tall], false, false))).toEqual(['- 0', '- 1']);
    expect(show(openings([tall, wide], false, true))).toEqual(['0 -', '1 -']);
  });
  test('two pages: the cover alone, then pairs in reading order', () => {
    expect(show(openings([tall, tall, tall, tall], true, false))).toEqual(['- 0', '1 2', '3 -']);
    expect(show(openings([tall, tall, tall, tall], true, true))).toEqual(['0 -', '2 1', '- 3']);
  });
  test('a wide drawing covers both sides', () => {
    expect(show(openings([tall, tall, wide, tall, tall], true, true))).toEqual(['0 -', '- 1', '2l 2r', '4 3']);
    expect(show(openings([wide, tall], true, false))).toEqual(['0l 0r', '1 -']);
  });
  test('finds the opening a page is on', () => {
    const s = openings([tall, tall, tall, tall], true, true);
    expect([0, 1, 2, 3, 9].map((p) => openingOf(s, p))).toEqual([0, 1, 1, 2, 0]);
  });
  test('the paper fits the usual page; long pictures are a webtoon', () => {
    expect(paperShape([tall, tall, wide], true)).toBeCloseTo(1.415);
    expect(isWebtoon([strip, strip, tall])).toBe(true);
    expect(isWebtoon([tall, tall, wide])).toBe(false);
  });
});
