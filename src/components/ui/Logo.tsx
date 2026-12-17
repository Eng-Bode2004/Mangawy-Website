import { Link } from 'react-router-dom';
import { ART } from '@/data/catalog';

export function Logo({ to = '/', compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Mangawy">
      <img src={ART.logo} alt="" className="h-9 w-9 rounded-xl shadow-[0_0_18px_rgba(255,122,26,.35)]" />
      {!compact && <span dir="ltr" className="font-display text-lg font-black tracking-[0.14em] text-gradient">MANGAWY</span>}
    </Link>
  );
}
