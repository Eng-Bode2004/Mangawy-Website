import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Package, Store, X } from 'lucide-react';
import { shopApi, type Order } from '@/api';
import { useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n/I18nProvider';
import { useShoppingText } from '@/i18n/shopping';
import { LoadError, NeedsAccount, OrderBadge, useShopError } from '@/components/shop/common';
import { Empty, PageLoader, useToast } from '@/components/ui/Feedback';

/** The customer's own orders. */
export function OrdersPage() {
  const s = useShoppingText();
  return (
    <div>
      <p className="hud-label">{s.mine.kicker}</p>
      <h1 className="mt-1 font-display text-3xl font-black">{s.mine.title}</h1>
      <p className="mt-2 text-ink-muted">{s.mine.copy}</p>
      <div className="mt-6"><NeedsAccount><Orders /></NeedsAccount></div>
    </div>
  );
}

function Orders() {
  const s = useShoppingText();
  const { data, error, loading, reload } = useApi(() => shopApi.orders(), [], 60_000);
  if (loading) return <PageLoader />;
  if (!data) return error ? <LoadError retry={reload} /> : null;
  if (!data.length) return <Empty icon={<Package />} title={s.mine.empty} copy={s.mine.emptyCopy} action={<Link to="/app/shops" className="btn-primary"><Store className="h-4 w-4" /> {s.mine.browse}</Link>} />;
  return <ul className="space-y-3">{data.map((o) => <OrderCard key={o.id} order={o} />)}</ul>;
}

function OrderCard({ order: o }: { order: Order }) {
  const { money, num, date } = useI18n();
  const s = useShoppingText();
  const toast = useToast();
  const errorOf = useShopError();
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    if (!window.confirm(s.mine.confirmCancel(o.number))) return;
    setBusy(true);
    try {
      await shopApi.cancelOrder(o.id);
      toast(s.mine.cancelled);
    } catch (e) {
      toast(errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-display text-lg font-black" dir="ltr">{o.number}</p>
        <OrderBadge status={o.status} />
        <p className="ms-auto text-sm text-ink-dim">{date(o.createdAt)}</p>
      </div>
      <Link to={`/app/shops/${o.shopId}`} className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-plasma hover:underline"><Store className="h-3.5 w-3.5" /> {o.shopName}</Link>
      <ul className="mt-3 space-y-1">
        {o.items.map((i) => (
          <li key={i.itemId} className="flex justify-between gap-3"><span className="min-w-0 truncate font-semibold">{num(i.quantity)} × <bdi>{i.name}</bdi></span><span className="shrink-0 text-ink-muted">{money(i.price * i.quantity)}</span></li>
        ))}
      </ul>
      <p className="mt-3 flex items-start gap-1.5 text-sm text-ink-dim"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <bdi>{o.customer.address}, {o.customer.city}</bdi></p>
      {o.status === 'cancelled' && <p className="mt-2 text-sm text-ink-muted">{o.cancelledBy === 'shop' ? s.mine.byShop : s.mine.byYou} {o.cancelledBy === 'shop' && o.cancelReason}</p>}
      <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3">
        <p className="font-display text-xl font-black text-plasma">{money(o.total)}</p>
        {o.status === 'new' && <button type="button" className="btn-ghost px-4 py-2 text-xs hover:text-magenta" disabled={busy} onClick={() => void cancel()}><X className="h-4 w-4" /> {s.mine.cancel}</button>}
      </div>
    </li>
  );
}
