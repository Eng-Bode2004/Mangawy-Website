import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import type { AnimeTitle, MangaTitle } from '@/data/catalog';
import { useI18n } from '@/i18n/I18nProvider';
import { Cover } from '@/components/ui/Cover';

export function MangaCard({ manga, badge }: { manga: MangaTitle; badge?: string }) {
  const { t, num } = useI18n();
  return (
    <Link to={`/app/manga/${manga.id}`} className="group block">
      <div className="relative">
        <Cover title={manga.title} accent={manga.accent} image={manga.cover} figure={manga.figure} focus={manga.coverAlignment} className="holo aspect-[3/4] rounded-2xl border border-white/10 text-[15px] transition duration-500 group-hover:-translate-y-1 group-hover:shadow-neon" />
        <span className="absolute start-2 top-2 flex items-center gap-1 rounded-full bg-void/70 px-2 py-0.5 text-xs font-bold backdrop-blur">
          <Star className="h-3 w-3 fill-plasma text-plasma" /> {num(manga.rating)}
        </span>
        {(badge || manga.isNew) && <span className="absolute end-2 top-2 rounded-full bg-orange px-2 py-0.5 text-[11px] font-extrabold text-void">{badge ?? t.app.new}</span>}
      </div>
      <p className="mt-2 truncate font-extrabold">{manga.title}</p>
      <p className="truncate text-sm text-ink-dim">{manga.author}</p>
    </Link>
  );
}

export function AnimeCard({ anime, note }: { anime: AnimeTitle; note?: string }) {
  const { t, num } = useI18n();
  return (
    <Link to={`/app/${anime.kind === 'movie' ? 'movies' : 'series'}?q=${encodeURIComponent(anime.title)}`} className="group block">
      <div className="relative">
        <Cover title={anime.title} accent={anime.accent} image={anime.art} figure={anime.figure} focus={anime.artAlignment} className="aspect-video rounded-2xl border border-white/[0.06] text-[13px] transition duration-500 group-hover:-translate-y-1 group-hover:shadow-neon-cyan" />
        <span className="absolute start-2 top-2 rounded-full bg-void/70 px-2 py-0.5 font-hud text-[10px] uppercase tracking-[0.16em] backdrop-blur">{t.kinds[anime.kind]}</span>
        <span className="absolute end-2 top-2 flex items-center gap-1 rounded-full bg-void/70 px-2 py-0.5 text-xs font-bold backdrop-blur">
          <Star className="h-3 w-3 fill-plasma text-plasma" /> {num(anime.rating)}
        </span>
      </div>
      <p className="mt-2 truncate font-extrabold">{anime.title}</p>
      <p className="truncate text-sm text-ink-dim">{note ?? `${anime.year} · ${anime.studio}`}</p>
    </Link>
  );
}

export function SectionTitle({ kicker, title, action }: { kicker?: string; title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {kicker && <p className="hud-label">{kicker}</p>}
        <h2 className="mt-1 font-display text-2xl font-black">{title}</h2>
        <div className="neon-rule" />
      </div>
      {action}
    </div>
  );
}
