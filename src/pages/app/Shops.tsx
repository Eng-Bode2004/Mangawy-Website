import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, Heart, AtSign, MapPin, MessageCircle, Package, Phone, Search, ShoppingBag, ShoppingCart, Store } from 'lucide-react';
import { shopApi as api, SHOP_CATEGORIES, type ShopCategory } from '@/api';
import { mangaApi } from '@/api/manga';
import { animeById, mangaById } from '@/data/catalog';
import { useI18n } from '@/i18n/I18nProvider';
import { useApi } from '@/hooks/useApi';
import { OrderForm } from '@/components/shop/OrderForm';
import { LoadError, NeedsAccount } from '@/components/shop/common';
import { useShoppingText } from '@/i18n/shopping';
import { ItemCard, ShopCard } from '@/components/app/ShopCards';
import { SectionTitle } from '@/components/app/TitleCards';
import { Empty, PageLoader, useToast } from '@/components/ui/Feedback';

/** Digits only, Egyptian numbers in international form, for wa.me links. */
const whatsapp = (phone: string) => {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('0')) d = `20${d.slice(1)}`;
  return `https://wa.me/${d}`;
};

const WISHLIST_KEY = 'mangawy_wishlist';
function useWishlist() {
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_KEY) ?? '[]') as string[];
    } catch {
      return [];
    }
  };
  const [list, setList] = useState<string[]>(read);
  const toggle = (id: string) => {
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    setList(next);
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    return next.includes(id);
  };
  return { list, toggle };
}

export function ShopsPage() {
  const { t } = useI18n();
  const [category, setCategory] = useState<ShopCategory | undefined>();
  const [search, setSearch] = useState('');
  const { data: shops, loading, error, reload } = useApi(() => api.shops(), []);
  const { data: items } = useApi(() => api.items({ category, search }), [category, search]);
  const { list: wish } = useWishlist();

  return (
    <div>
      <section className="panel-glow cut relative overflow-hidden p-6 sm:p-8">
        <img src="/art/item_chest.png" alt="" className="pointer-events-none absolute -bottom-6 end-0 h-32 opacity-25 sm:h-60 sm:opacity-60" />
        <div className="relative max-w-xl">
          <p className="hud-label">{t.shop.kicker}</p>
          <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{t.shop.title}</h1>
          <p className="mt-2 text-ink-muted">{t.shop.copy}</p>
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t.shop.search} className="field ps-11" aria-label={t.shop.search} />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle kicker={t.shop.verifiedKicker} title={t.shop.shops} />
        {loading ? <PageLoader /> : error && !shops ? <LoadError retry={reload} /> : shops?.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{shops.map((s) => <ShopCard key={s.id} shop={s} />)}</div>
        ) : (
          <Empty icon={<Store />} title={t.shop.noShops} />
        )}
      </section>

      <section className="mt-10">
        <SectionTitle title={t.shop.items} action={wish.length ? <span className="flex items-center gap-1 text-sm text-ink-muted"><Heart className="h-4 w-4 fill-magenta text-magenta" /> {wish.length}</span> : undefined} />
        <div className="mb-5 flex flex-wrap gap-2">
          <button type="button" className={`chip ${!category ? 'chip-on' : ''}`} onClick={() => setCategory(undefined)}>{t.common.all}</button>
          {SHOP_CATEGORIES.map((c) => <button key={c} type="button" className={`chip ${category === c ? 'chip-on' : ''}`} onClick={() => setCategory(c)}>{t.categories[c]}</button>)}
        </div>
        {items?.length ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((i) => <ItemCard key={i.id} item={i} shop={shops?.find((s) => s.id === i.shopId)} />)}</div>
        ) : (
          <Empty icon={<ShoppingBag />} title={t.common.noResults} />
        )}
      </section>
    </div>
  );
}

export function ShopPage() {
  const { id = '' } = useParams();
  const { t, date } = useI18n();
  const { data: shop, loading, error } = useApi(() => api.shop(id), [id]);
  const { data: items } = useApi(() => api.items({ shopId: id }), [id]);
  if (loading) return <PageLoader />;
  if (error || !shop) return <Empty icon={<Store />} title={t.common.notFound} action={<Link to="/app/shops" className="btn-ghost">{t.common.back}</Link>} />;
  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.06]">
        <div className="h-44 bg-gradient-to-br from-orange/30 via-nebula to-deep sm:h-56">
          {shop.banner && <img src={shop.banner} alt="" className="h-full w-full object-cover opacity-70" />}
        </div>
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-end">
          <div className="-mt-16 h-24 w-24 shrink-0 overflow-hidden rounded-3xl border-4 border-void bg-deep sm:-mt-20 sm:h-28 sm:w-28">
            {shop.logo ? <img src={shop.logo} alt="" className="h-full w-full object-contain p-2" /> : <span className="grid h-full place-items-center text-4xl">🏪</span>}
          </div>
          <div className="flex-1">
            <h1 className="flex items-center gap-2 font-display text-3xl font-black">{shop.name} <BadgeCheck className="h-6 w-6 text-mint" aria-label={t.shop.verified} /></h1>
            <p className="text-ink-muted">{shop.tagline}</p>
          </div>
          <ContactButtons phone={shop.phone} instagram={shop.instagram} />
        </div>
      </section>
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <p className="text-lg leading-relaxed">{shop.description}</p>
        <div className="panel space-y-2 p-5 text-sm">
          <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-plasma" /> {[shop.address, shop.city].filter(Boolean).join(', ')}</p>
          <p className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-mint" /> {t.shop.verifiedSince(date(shop.reviewedAt ?? shop.createdAt))}</p>
          <div className="flex flex-wrap gap-1.5 pt-2">{shop.categories.map((c) => <span key={c} className="chip text-xs">{t.categories[c]}</span>)}</div>
        </div>
      </section>
      <section className="mt-10">
        <SectionTitle title={t.shop.items} />
        {items?.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((i) => <ItemCard key={i.id} item={i} />)}</div> : <Empty icon={<Package />} title={t.shop.noItems} />}
      </section>
    </div>
  );
}

function ContactButtons({ phone, instagram }: { phone: string; instagram?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap gap-2">
      <a href={whatsapp(phone)} target="_blank" rel="noopener noreferrer" className="btn-primary px-4 py-2.5 text-xs"><MessageCircle className="h-4 w-4" /> {t.shop.whatsapp}</a>
      <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="btn-ghost px-4 py-2.5 text-xs"><Phone className="h-4 w-4" /> {t.shop.call}</a>
      {instagram && <a href={`https://instagram.com/${encodeURIComponent(instagram)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost px-4 py-2.5 text-xs" aria-label="Instagram"><AtSign className="h-4 w-4" /></a>}
    </div>
  );
}

/** The manga an item belongs to. Items from before the real library point at a sample one: those search by name. */
function MangaChip({ id }: { id: string }) {
  const { lang } = useI18n();
  const sample = mangaById(id);
  const [title, setTitle] = useState(sample?.title);
  useEffect(() => {
    if (!sample) mangaApi.get(id, lang).then((m) => setTitle(m.title), () => undefined);
  }, [id, lang, sample]);
  if (!title) return null;
  return <Link to={sample ? `/app/manga?q=${encodeURIComponent(title)}` : `/app/manga/${id}`} className="chip">📖 {title}</Link>;
}

export function ItemPage() {
  const { id = '' } = useParams();
  const { t, money, num } = useI18n();
  const toast = useToast();
  const { data, loading, error } = useApi(() => api.item(id), [id]);
  const { list, toggle } = useWishlist();
  const [image, setImage] = useState(0);
  const [ordering, setOrdering] = useState(false);
  const s = useShoppingText();
  if (loading) return <PageLoader />;
  if (error || !data) return <Empty icon={<Package />} title={t.common.notFound} action={<Link to="/app/shops" className="btn-ghost">{t.common.back}</Link>} />;
  const { item, shop } = data;
  const anime = item.animeId ? animeById(item.animeId) : undefined;
  const saved = list.includes(item.id);
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div>
        <div className="panel aspect-square overflow-hidden bg-gradient-to-br from-nebula to-deep">
          <img src={item.images[image]} alt={item.name} className="h-full w-full object-contain p-8" />
        </div>
        {item.images.length > 1 && (
          <div className="mt-3 flex gap-2">
            {item.images.map((src, i) => (
              <button key={i} type="button" onClick={() => setImage(i)} className={`h-16 w-16 overflow-hidden rounded-xl border ${i === image ? 'border-orange' : 'border-edge'}`} aria-label={`${i + 1}`}>
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="hud-label">{t.categories[item.category]}</p>
        <h1 className="mt-1 font-display text-3xl font-black">{item.name}</h1>
        <p className="mt-3 font-display text-3xl font-black text-plasma">{money(item.price)}</p>
        <p className={`mt-1 text-sm font-bold ${item.stock === 0 ? 'text-magenta' : item.stock <= 3 ? 'text-plasma' : 'text-mint'}`}>
          {item.stock === 0 ? t.shop.soldOut : t.shop.inStock(num(item.stock))}
        </p>
        <p className="mt-5 text-lg leading-relaxed text-ink-muted">{item.description}</p>
        {(anime || item.mangaId) && (
          <div className="mt-5 flex flex-wrap gap-2">
            {anime && <Link to={`/app/${anime.kind === 'movie' ? 'movies' : 'series'}?q=${encodeURIComponent(anime.title)}`} className="chip">▶ {anime.title}</Link>}
            {item.mangaId && <MangaChip id={item.mangaId} />}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {!ordering && item.stock > 0 && <button type="button" onClick={() => setOrdering(true)} className="btn-primary"><ShoppingCart className="h-4 w-4" /> {s.order.now}</button>}
          <button type="button" onClick={() => toast(toggle(item.id) ? t.shop.saved : t.shop.unsaved)} className="btn-ghost">
            <Heart className={`h-4 w-4 ${saved ? 'fill-magenta text-magenta' : ''}`} /> {saved ? t.shop.inWishlist : t.shop.addWishlist}
          </button>
        </div>
        {ordering && <div className="mt-6"><NeedsAccount><OrderForm item={item} /></NeedsAccount></div>}
        <Link to={`/app/shops/${shop.id}`} className="panel mt-8 flex items-center gap-4 p-4 hover:border-orange/40">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-deep">{shop.logo ? <img src={shop.logo} alt="" className="h-full w-full object-contain p-1" /> : '🏪'}</div>
          <div className="flex-1">
            <p className="flex items-center gap-1.5 font-extrabold">{shop.name} <BadgeCheck className="h-4 w-4 text-mint" /></p>
            <p className="text-sm text-ink-muted">{shop.city}</p>
          </div>
        </Link>
        <div className="mt-4">
          <p className="mb-2 text-sm text-ink-muted">{s.order.questions}</p>
          <ContactButtons phone={shop.phone} instagram={shop.instagram} />
        </div>
      </div>
    </div>
  );
}
