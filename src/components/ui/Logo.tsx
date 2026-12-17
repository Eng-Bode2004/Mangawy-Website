import { Link } from 'react-router-dom';
import { ART } from '@/data/catalog';

// compactOnPhone: icon only on narrow phones (< 400px), where a header has no room for the wordmark.
export function Logo({ to = '/', compact = false, compactOnPhone = false }: { to?: string; compact?: boolean; compactOnPhone?: boolean }) {
  return (
    <Link to={to} className="flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label="Mangawy">
      <img src={ART.logo} alt="" className="h-8 w-8 rounded-xl shadow-[0_0_18px_rgba(255,122,26,.35)] sm:h-9 sm:w-9" />
      {!compact && <span dir="ltr" className={`${compactOnPhone ? 'hidden min-[400px]:inline' : ''} font-display text-base font-black tracking-[0.1em] text-gradient sm:text-lg sm:tracking-[0.14em]`}>MANGAWY</span>}
    </Link>
  );
}
