import { Link } from 'react-router-dom';
import { BadgeCheck, MapPin } from 'lucide-react';
import type { Shop, ShopItem } from '@/api';
import { useI18n } from '@/i18n/I18nProvider';

export function ItemCard({ item, shop }: { item: ShopItem; shop?: Shop }) {
  const { t, money } = useI18n();
  return (
    <Link to={`/app/items/${item.id}`} className="group panel block overflow-hidden transition hover:-translate-y-1 hover:border-orange/40">
      <div className="relative aspect-square bg-gradient-to-br from-nebula to-deep">
        <img src={item.images[0]} alt="" loading="lazy" className="h-full w-full object-contain p-4 transition duration-500 group-hover:scale-105" />
        {item.stock === 0 && <span className="absolute start-3 top-3 rounded-full bg-magenta px-2 py-0.5 text-xs font-extrabold">{t.shop.soldOut}</span>}
        {item.stock > 0 && item.stock <= 3 && <span className="absolute start-3 top-3 rounded-full bg-plasma px-2 py-0.5 text-xs font-extrabold text-void">{t.shop.lowStock}</span>}
      </div>
      <div className="p-4">
        <p className="truncate font-extrabold">{item.name}</p>
        {shop && <p className="truncate text-sm text-ink-dim">{shop.name}</p>}
        <p className="mt-2 font-display text-lg font-black text-plasma">{money(item.price)}</p>
      </div>
    </Link>
  );
}

export function ShopCard({ shop }: { shop: Shop }) {
  const { t } = useI18n();
  return (
    <Link to={`/app/shops/${shop.id}`} className="group panel flex min-w-0 items-center gap-4 p-4 transition hover:border-orange/40">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-edge bg-deep">
        {shop.logo ? <img src={shop.logo} alt="" className="h-full w-full object-contain p-1.5" /> : <span className="grid h-full place-items-center text-2xl">🏪</span>}
      </div>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 truncate font-extrabold">
          {shop.name} <BadgeCheck className="h-4 w-4 shrink-0 text-mint" aria-label={t.shop.verified} />
        </p>
        <p className="truncate text-sm text-ink-muted">{shop.tagline}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-ink-dim">
          <MapPin className="h-3 w-3" /> {shop.city}
        </p>
      </div>
    </Link>
  );
}
