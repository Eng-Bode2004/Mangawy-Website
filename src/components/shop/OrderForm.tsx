import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, CheckCircle2, Minus, Plus, ShoppingCart } from 'lucide-react';
import { shopApi, type Order, type ShopItem } from '@/api';
import { useI18n } from '@/i18n/I18nProvider';
import { useShoppingText } from '@/i18n/shopping';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { useShopError } from './common';

const PHONE = /^\+?[0-9 ()-]{8,18}$/;

/** Order one product, paid in cash on delivery. */
export function OrderForm({ item }: { item: ShopItem }) {
  const { money, num } = useI18n();
  const s = useShoppingText();
  const o = s.order;
  const errorOf = useShopError();
  const [quantity, setQuantity] = useState(1);
  const [v, setV] = useState({ name: '', phone: '', city: '', address: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const [done, setDone] = useState<Order>();
  const max = Math.min(20, item.stock);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    if (error?.field === k) setError(undefined);
  };
  const err = (f: string) => (error?.field === f ? o.fields[f] ?? error.text : undefined);

  // Start from the address of the last order.
  useEffect(() => {
    shopApi.orders().then(
      ([last]) => last && setV((x) => (x.name || x.phone || x.city || x.address ? x : { ...x, ...last.customer })),
      () => undefined,
    );
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const wrong = v.name.trim().length < 2 ? 'name' : !PHONE.test(v.phone.trim()) ? 'phone' : v.city.trim().length < 2 ? 'city' : v.address.trim().length < 5 ? 'address' : null;
    if (wrong) return setError({ text: '', field: wrong });
    setBusy(true);
    setError(undefined);
    try {
      setDone(await shopApi.order({ ...v, note: v.note.trim() || undefined, items: [{ itemId: item.id, quantity }] }));
    } catch (ex) {
      setError(errorOf(ex));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="panel border-mint/40 p-5" role="status">
        <p className="flex items-center gap-2 text-lg font-extrabold"><CheckCircle2 className="h-5 w-5 text-mint" /> {o.sent}</p>
        <p className="mt-2 text-ink-muted">{o.sentCopy(done.number)}</p>
        <Link to="/app/orders" className="btn-ghost mt-4">{o.see}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="panel space-y-4 p-5" noValidate>
      <h2 className="text-lg font-extrabold">{o.title}</h2>
      {error && !(error.field && o.fields[error.field]) && <Alert>{error.text}</Alert>}
      <div>
        <span className="label">{o.quantity}</span>
        <div className="flex items-center gap-3">
          <button type="button" className="grid h-10 w-10 place-items-center rounded-xl border border-edge disabled:opacity-40" onClick={() => setQuantity((q) => q - 1)} disabled={quantity <= 1} aria-label={o.less}><Minus className="h-4 w-4" /></button>
          <span className="w-8 text-center font-display text-xl font-black" aria-live="polite">{num(quantity)}</span>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-xl border border-edge disabled:opacity-40" onClick={() => setQuantity((q) => q + 1)} disabled={quantity >= max} aria-label={o.more}><Plus className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={o.name} error={err('name')}><TextInput value={v.name} onChange={set('name')} invalid={!!err('name')} autoComplete="name" maxLength={80} /></Field>
        <Field label={o.phone} error={err('phone')}><TextInput value={v.phone} onChange={set('phone')} invalid={!!err('phone')} autoComplete="tel" inputMode="tel" dir="ltr" maxLength={18} /></Field>
      </div>
      <Field label={o.city} error={err('city')}><TextInput value={v.city} onChange={set('city')} invalid={!!err('city')} autoComplete="address-level2" maxLength={80} /></Field>
      <Field label={o.address} error={err('address')} hint={o.addressHint}><TextInput dir="auto" value={v.address} onChange={set('address')} invalid={!!err('address')} autoComplete="street-address" maxLength={300} /></Field>
      <Field label={o.note}><TextArea value={v.note} onChange={set('note')} maxLength={300} /></Field>
      <p className="flex items-start gap-2 text-sm text-ink-muted"><Banknote className="mt-0.5 h-4 w-4 shrink-0 text-mint" /> {o.cash}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p><span className="label">{o.total}</span><span className="font-display text-2xl font-black text-plasma">{money(item.price * quantity)}</span></p>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? <Spinner className="text-void" /> : <><ShoppingCart className="h-4 w-4" /> {o.send}</>}</button>
      </div>
    </form>
  );
}
