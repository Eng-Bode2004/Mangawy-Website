// Watch and reading history. Watching comes from the live API; reading from
// the local manga reader.
import { Link } from 'react-router-dom';
import { mangaById } from '@/data/catalog';
import { useI18n } from '@/i18n/I18nProvider';
import { useProgress } from '@/lib/progress';
import { Empty } from '@/components/ui/Feedback';
import { LiveContinue } from './Watch';

export function HistoryPage() {
  const { t, num } = useI18n();
  const { progress, version } = useProgress();
  void version;
  const reading = Object.entries(progress.readingHistory());
  return (
    <div>
      <p className="hud-label">{t.history.kicker}</p>
      <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{t.history.title}</h1>
      <LiveContinue title={t.history.watched} />
      <p className="mt-4 text-sm text-ink-muted">
        <Link to="/app/series" className="font-bold text-plasma">{t.home.watch}</Link>
      </p>
      <section className="mt-10">
        <h2 className="font-display text-2xl font-black">{t.history.read}</h2>
        {reading.length ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {reading.map(([mangaId, chapters]) => (
              <Link key={mangaId} to={`/app/manga/${mangaId}`} className="panel p-4 hover:border-orange/40">
                <p className="font-extrabold">{mangaById(mangaId)?.title ?? mangaId}</p>
                <p className="text-sm text-ink-muted">{t.history.chaptersRead(num(chapters.length), num(chapters.at(-1) ?? 0))}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-4"><Empty title={t.history.noneRead} action={<Link to="/app/manga" className="btn-primary">{t.home.read}</Link>} /></div>
        )}
      </section>
    </div>
  );
}
