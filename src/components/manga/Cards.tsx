// Manga covers for the library, the home page and the reading history.
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { mangaApi, type MangaCard, type ReadingItem } from '@/api/manga';
import { useLive } from '@/hooks/useLive';
import { useI18n } from '@/i18n/I18nProvider';
import { useMangaText } from '@/i18n/manga';
import { Cover } from '@/components/ui/Cover';

export function MangaCover({ manga, className = '' }: { manga: Pick<MangaCard, 'title' | 'coverUrl'>; className?: string }) {
  return manga.coverUrl ? <img src={manga.coverUrl} alt="" loading="lazy" className={`bg-white/5 object-cover ${className}`} /> : <Cover title={manga.title} accent="#00e5ff" className={className} />;
}

export function MangaTile({ manga: m, extra }: { manga: MangaCard; extra?: ReactNode }) {
  const t = useMangaText();
  const { num } = useI18n();
  const ready = m.readyChapters > 0;
  return (
    <Link to={`/app/manga/${m.id}`} className="group block" data-testid="manga-card">
      {/* A closed book: it opens a little under the pointer. */}
      <div className="[perspective:900px]">
        <div className="holo relative origin-left overflow-hidden rounded-xl ring-1 ring-white/10 transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_18px_40px_-14px_rgba(0,229,255,.5),0_0_0_1px_rgba(0,229,255,.4)] group-hover:[transform:rotateY(-14deg)] rtl:origin-right rtl:group-hover:[transform:rotateY(14deg)]">
          <MangaCover manga={m} className="aspect-[3/4] w-full transition duration-700 group-hover:scale-[1.04]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void/85 via-void/5 to-transparent" />
          <span className="pointer-events-none absolute inset-y-0 start-0 w-3 bg-gradient-to-r from-white/25 via-black/25 to-transparent rtl:bg-gradient-to-l" />
          {m.isNew && <span className="absolute end-2 top-2 rounded-md bg-gradient-to-r from-magenta to-orange px-1.5 py-0.5 text-[11px] font-extrabold text-void">{t.isNew}</span>}
          <span className={`absolute inset-x-2 bottom-2 rounded-md px-1.5 py-0.5 text-center text-[11px] font-bold backdrop-blur-md ${ready ? 'bg-gradient-to-r from-cyan to-cyan-200 text-void shadow-[0_0_16px_rgba(0,229,255,.45)]' : 'border border-white/10 bg-void/60 text-ink-dim'}`}>{ready ? t.ready(num(m.readyChapters)) : t.soon}</span>
        </div>
      </div>
      <p dir="auto" className="mt-2 line-clamp-2 text-start font-bold transition group-hover:text-cyan">{m.title}</p>
      <p className="truncate text-xs text-ink-muted">{[m.author, m.genres[0]?.name].filter(Boolean).join(' · ')}</p>
      {extra}
    </Link>
  );
}

/** Manga I opened, the latest first; null while loading. */
export function useReadingHistory() {
  const state = useLive();
  const { lang } = useI18n();
  const [items, setItems] = useState<ReadingItem[] | null>(null);
  useEffect(() => {
    if (state === 'loading') return;
    if (!state.startsWith('in:')) return setItems([]);
    let off = false;
    mangaApi.history(lang).then((r) => !off && setItems(r.items), () => !off && setItems([]));
    return () => {
      off = true;
    };
  }, [state, lang]);
  return items;
}

export function ReadingRow({ item: r }: { item: ReadingItem }) {
  const t = useMangaText();
  const { num } = useI18n();
  const part = r.chapter ? Math.min(100, (r.page / r.chapter.pageCount) * 100) : 0;
  return (
    <Link to={r.chapter && part < 100 ? `/app/manga/${r.manga.id}/read/${r.chapter.id}` : `/app/manga/${r.manga.id}`} className="panel group flex items-center gap-3 p-2.5 transition duration-300 hover:-translate-y-0.5 hover:border-cyan/40 sm:gap-4 sm:p-3" data-testid="reading-item">
      <MangaCover manga={r.manga} className="h-20 w-[60px] shrink-0 rounded-xl text-[9px] ring-1 ring-white/10 sm:h-24 sm:w-[72px]" />
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-start font-extrabold transition group-hover:text-cyan">{r.manga.title}</span>
        <span className="block truncate text-sm text-ink-muted">{r.chapter ? `${t.chapter(num(r.chapter.number))} · ${t.onPage(num(r.page), num(r.chapter.pageCount))}` : t.soon}</span>
        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-gradient-to-r from-cyan to-mint shadow-[0_0_10px_rgba(0,229,255,.7)]" style={{ width: `${part}%` }} /></span>
        {!!r.finishedChapters && <span className="mt-1.5 block text-xs text-ink-dim">{t.chaptersRead(num(r.finishedChapters))}</span>}
      </span>
    </Link>
  );
}
