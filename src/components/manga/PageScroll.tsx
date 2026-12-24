// The chapter as one long page, for webtoons and for people who like to scroll.
import { useEffect, useRef, type ReactNode } from 'react';
import type { ChapterPage } from '@/api/manga';
import { isWebtoon } from '@/lib/book';

export function PageScroll({ pages, page, width, onPage, onTap, label, end }: {
  pages: ChapterPage[];
  page: number;
  /** Of the pages, in pixels; never more than the screen. */
  width: number;
  onPage: (page: number) => void;
  onTap: () => void;
  label: (page: number) => string;
  end: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  /** The page the scroll itself reported: no need to scroll to it. */
  const reported = useRef(-1);
  const joined = isWebtoon(pages);

  useEffect(() => {
    if (page === reported.current) return;
    reported.current = page;
    const box = root.current!;
    const one = box.querySelector(`[data-page="${page}"]`);
    if (one) box.scrollTop += one.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }, [page]);

  useEffect(() => {
    const el = root.current!;
    let frame = 0;
    const look = () => {
      frame = 0;
      const line = el.getBoundingClientRect().top + el.clientHeight / 2;
      let on = 0;
      for (const p of el.querySelectorAll<HTMLElement>('[data-page]')) {
        if (p.getBoundingClientRect().top > line) break;
        on = Number(p.dataset.page);
      }
      // The very end counts as the last page, however short it is.
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) on = pages.length - 1;
      if (on !== reported.current) {
        reported.current = on;
        onPage(on);
      }
    };
    const scrolled = () => {
      frame ||= requestAnimationFrame(look);
    };
    el.addEventListener('scroll', scrolled, { passive: true });
    el.focus({ preventScroll: true });
    return () => {
      el.removeEventListener('scroll', scrolled);
      cancelAnimationFrame(frame);
    };
  }, [onPage, pages.length]);

  return (
    <div ref={root} tabIndex={-1} onClick={onTap} data-testid="page-scroll" className="absolute inset-0 overflow-y-auto overscroll-contain outline-none">
      <div className={`mx-auto max-w-full ${joined ? '' : 'space-y-3 py-3'}`} style={{ width }}>
        {pages.map((p, i) => (
          <img
            key={p.number}
            data-page={i}
            src={p.url}
            alt={label(i)}
            width={p.width}
            height={p.height}
            loading={Math.abs(i - page) < 3 ? 'eager' : 'lazy'}
            className={`book-paper block h-auto w-full ${joined && i ? '-mt-px' : ''}`}
          />
        ))}
        <div className="px-4 py-14" onClick={(e) => e.stopPropagation()}>{end}</div>
      </div>
    </div>
  );
}
