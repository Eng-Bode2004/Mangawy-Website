import { useState } from 'react';
import { Check, MapPin, MessageSquare, Package, Phone, Truck, X } from 'lucide-react';
import { shopApi, type Order, type OrderStatus } from '@/api';
import { useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n/I18nProvider';
import { useShoppingText } from '@/i18n/shopping';
import { LoadError, OrderBadge, useShopError } from '@/components/shop/common';
import { Empty, PageLoader, useToast } from '@/components/ui/Feedback';

const LIMIT = 20;
const FILTERS: (OrderStatus | undefined)[] = [undefined, 'new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

/** The shop's orders, with the next step for each. Checks for new ones every half minute. */
export function OrdersPanel() {
  const { num } = useI18n();
  const s = useShoppingText();
  const [status, setStatus] = useState<OrderStatus | undefined>();
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(() => shopApi.shopOrders({ status, page, limit: LIMIT }), [status, page], 30_000);
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-black">{s.shop.orders}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((f) => <button key={f ?? 'all'} type="button" className={`chip ${status === f ? 'chip-on' : ''}`} aria-pressed={status === f} onClick={() => { setStatus(f); setPage(1); }}>{f ? s.status[f] : s.shop.all}</button>)}
      </div>
      <div className="mt-4">
        {loading ? <PageLoader /> : !data ? (error ? <LoadError retry={reload} /> : null) : data.items.length ? (
          <ul className="space-y-3">{data.items.map((o) => <Row key={o.id} order={o} />)}</ul>
        ) : (
          <Empty icon={<Package />} title={s.shop.noOrders} copy={s.shop.noOrdersCopy} />
        )}
        {data && data.total > LIMIT && (
          <div className="mt-4 flex items-center justify-center gap-3 text-sm">
            <button type="button" className="btn-ghost px-4 py-2 text-xs" disabled={page === 1} onClick={() => setPage(page - 1)}>{s.shop.previous}</button>
            <span dir="ltr">{num(page)} / {num(Math.ceil(data.total / LIMIT))}</span>
            <button type="button" className="btn-ghost px-4 py-2 text-xs" disabled={page * LIMIT >= data.total} onClick={() => setPage(page + 1)}>{s.shop.next}</button>
          </div>
        )}
      </div>
    </section>
  );
}

function Row({ order: o }: { order: Order }) {
  const { money, num, ago } = useI18n();
  const s = useShoppingText();
  const toast = useToast();
  const errorOf = useShopError();
  const [busy, setBusy] = useState(false);
  const move = async (status: Exclude<OrderStatus, 'new'>, reason?: string) => {
    setBusy(true);
    try {
      await shopApi.moveOrder(o.id, status, reason);
      toast(s.shop.moved(o.number, s.status[status]));
    } catch (e) {
      toast(errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  const cancel = () => {
    const reason = window.prompt(s.shop.cancelAsk(o.number));
    if (reason !== null) void move('cancelled', reason.trim().slice(0, 300) || undefined);
  };
  const open = o.status === 'new' || o.status === 'confirmed' || o.status === 'shipped';
  return (
    <li className={`panel p-4 ${open ? '' : 'opacity-75'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-display text-lg font-black" dir="ltr">{o.number}</p>
        <OrderBadge status={o.status} />
        <p className="text-sm text-ink-dim">{ago(o.createdAt)}</p>
        <p className="ms-auto font-display text-lg font-black text-plasma">{money(o.total)}</p>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ul className="space-y-1">{o.items.map((i) => <li key={i.itemId} className="font-semibold">{num(i.quantity)} × <bdi>{i.name}</bdi></li>)}</ul>
        <div className="space-y-1 text-sm text-ink-muted">
          {o.customer.name && <p className="font-bold text-ink">{o.customer.name}</p>}
          {o.customer.phone && <a href={`tel:${o.customer.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-1.5 hover:text-ink"><Phone className="h-3.5 w-3.5" /> <span dir="ltr">{o.customer.phone}</span></a>}
          {o.customer.address && <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <bdi>{o.customer.address}, {o.customer.city}</bdi></p>}
          {o.note && <p className="flex items-start gap-1.5"><MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {o.note}</p>}
          {o.status === 'cancelled' && <p>{o.cancelledBy === 'customer' ? s.shop.byCustomer : o.cancelReason}</p>}
        </div>
      </div>
      {open && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
          {o.status === 'new' && <button type="button" disabled={busy} className="btn-primary px-4 py-2 text-xs" onClick={() => void move('confirmed')}><Check className="h-4 w-4" /> {s.shop.confirm}</button>}
          {o.status === 'confirmed' && <button type="button" disabled={busy} className="btn-primary px-4 py-2 text-xs" onClick={() => void move('shipped')}><Truck className="h-4 w-4" /> {s.shop.ship}</button>}
          {o.status !== 'new' && <button type="button" disabled={busy} className={`${o.status === 'shipped' ? 'btn-primary' : 'btn-ghost'} px-4 py-2 text-xs`} onClick={() => void move('delivered')}><Check className="h-4 w-4" /> {s.shop.deliver}</button>}
          <button type="button" disabled={busy} className="btn-ghost ms-auto px-4 py-2 text-xs hover:text-magenta" onClick={cancel}><X className="h-4 w-4" /> {s.shop.cancel}</button>
        </div>
      )}
    </li>
  );
}
