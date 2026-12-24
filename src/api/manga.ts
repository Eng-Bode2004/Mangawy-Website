// Manga on the Mangawy server: the library, a manga's chapters, its pages, and where I stopped.
import { live } from './live';

export interface MangaCard {
  id: string;
  title: string;
  otherTitle: string | null;
  author: string | null;
  coverUrl: string | null;
  genres: { key: string; name: string }[];
  status: 'ONGOING' | 'COMPLETED' | 'HIATUS';
  year: number | null;
  /** All its chapters, and how many of them can be read here. */
  chapterCount: number;
  readyChapters: number;
  isNew: boolean;
  updatedAt: string | null;
}
export interface MangaChapter {
  id: string;
  number: number;
  title: string | null;
  pageCount: number;
  publishedAt: string | null;
  isNew: boolean;
}
export interface MangaDetails extends MangaCard {
  synopsis: string;
  direction: 'RTL' | 'LTR';
  chapters: MangaChapter[];
}
export interface ChapterPage {
  number: number;
  url: string;
  width: number;
  height: number;
}
interface Near {
  id: string;
  number: number;
}
export interface ChapterPages {
  id: string;
  number: number;
  title: string | null;
  manga: { id: string; title: string; coverUrl: string | null; direction: 'RTL' | 'LTR' };
  pages: ChapterPage[];
  previous: Near | null;
  next: Near | null;
  resumePage: number;
}
export interface MyReading {
  chapterId: string | null;
  page: number | null;
  finishedChapterIds: string[];
}
export interface ReadingItem {
  manga: MangaCard;
  /** null: the chapter is gone. */
  chapter: (Near & { pageCount: number }) | null;
  page: number;
  finishedChapters: number;
  readAt: string;
}
export type MangaSort = 'latest' | 'popular' | 'title';

const qs = (q: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  return `?${p}`;
};

export const mangaApi = {
  list: (q: { q?: string; genre?: string; sort?: MangaSort; page?: number; limit?: number; lang: string }, signal?: AbortSignal) =>
    live.request<{ items: MangaCard[]; total: number; page: number; limit: number }>('GET', `/manga${qs(q)}`, undefined, { signal, auth: false }),
  genres: (lang: string) => live.request<{ items: { key: string; name: string }[] }>('GET', `/manga/genres${qs({ lang })}`, undefined, { auth: false }),
  get: (id: string, lang: string, signal?: AbortSignal) => live.request<MangaDetails>('GET', `/manga/${encodeURIComponent(id)}${qs({ lang })}`, undefined, { signal, auth: false }),
  mine: (id: string) => live.request<MyReading>('GET', `/manga/${encodeURIComponent(id)}/reading`),
  history: (lang: string) => live.request<{ items: ReadingItem[] }>('GET', `/manga/reading${qs({ lang })}`),
  chapter: (id: string, lang: string, signal?: AbortSignal) => live.request<ChapterPages>('GET', `/manga/chapters/${encodeURIComponent(id)}${qs({ lang })}`, undefined, { signal }),
  /** `keepalive`: also gets there while the page is closing. */
  savePage: (chapterId: string, page: number) => live.request<{ page: number; finished: boolean }>('PUT', `/manga/chapters/${encodeURIComponent(chapterId)}/reading`, { page }, { keepalive: true }),
};
