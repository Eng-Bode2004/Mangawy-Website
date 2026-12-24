import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { CircleHelp,
  AlertTriangle,
  BadgeCheck,
  Clock,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Package,
  Pencil,
  Plus,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { api, shopApi, SHOP_CATEGORIES, type ItemInput, type Shop, type ShopItem } from '@/api';
import { mangaApi } from '@/api/manga';
import { ANIME, mangaById } from '@/data/catalog';
import { TourHost } from '@/components/tour/TourHost';
import { useTourText } from '@/i18n/tour';
import { tour } from '@/lib/tour';
import { useI18n } from '@/i18n/I18nProvider';
import { useSession, useSignOut } from '@/lib/session';
import { useApi } from '@/hooks/useApi';
import { shrinkImage } from '@/lib/images';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { Alert, Empty, PageLoader, Spinner, useToast } from '@/components/ui/Feedback';
import { LoadError, NeedsAccount, useShopError } from '@/components/shop/common';
import { OrdersPanel } from '@/components/merchant/OrdersPanel';
import { SalesPanel } from '@/components/merchant/SalesPanel';
import { useShoppingText } from '@/i18n/shopping';
import { ItemCard } from '@/components/app/ShopCards';
import { ShopForm, emptyShop } from '@/components/merchant/ShopForm';

export function MerchantShell() {
  const { t } = useI18n();
  const signOut = useSignOut();
  const { replay } = useTourText();
  const link = ({ isActive }: { isActive: boolean }) => `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${isActive ? 'bg-orange/15 text-ink' : 'text-ink-muted hover:text-ink'}`;
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo to="/merchant" compact />
            <span className="hidden font-hud text-xs uppercase tracking-[0.2em] text-plasma sm:block">{t.merchant.console}</span>
          </div>
          <nav className="flex items-center gap-1">
            <NavLink to="/merchant" end className={link}><LayoutDashboard className="h-4 w-4" /><span className="hidden sm:inline">{t.merchant.dashboard}</span></NavLink>
            <NavLink to="/merchant/shop" className={link}><Settings className="h-4 w-4" /><span className="hidden sm:inline">{t.merchant.settings}</span></NavLink>
            <NavLink to="/app" className={link}><ShoppingBag className="h-4 w-4" /><span className="hidden sm:inline">{t.merchant.browse}</span></NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <LangToggle />
            <button type="button" onClick={() => tour.play('shop')} className="grid h-10 w-10 place-items-center rounded-xl border border-edge text-ink-muted hover:text-ink" aria-label={replay.button} title={replay.button} data-testid="tour-replay"><CircleHelp className="h-4 w-4" /></button>
            <button type="button" onClick={() => void signOut()} className="grid h-10 w-10 place-items-center rounded-xl border border-edge text-ink-muted hover:text-magenta" aria-label={t.app.signOut}><LogOut className="h-4 w-4 rtl:-scale-x-100" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <TourHost kind="shop"><NeedsAccount><Outlet /></NeedsAccount></TourHost>
      </main>
    </div>
  );
}

function StatusTimeline({ shop }: { shop: Shop }) {
  const { t, date } = useI18n();
  const steps = [
    { label: t.merchant.timeline.submitted, done: true, note: date(shop.submittedAt) },
    { label: t.merchant.timeline.review, done: shop.status !== 'pending', active: shop.status === 'pending', failed: shop.status === 'rejected' },
    { label: t.merchant.timeline.verified, done: shop.status === 'verified' },
    { label: t.merchant.timeline.items, done: false },
  ];
  return (
    <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.label} className={`rounded-2xl border p-4 ${s.failed ? 'border-magenta/50 bg-magenta/10' : s.done ? 'border-mint/40 bg-mint/[0.07]' : s.active ? 'border-plasma/50 bg-plasma/10' : 'border-edge'}`}>
          <span className="font-hud text-xs text-ink-dim">0{i + 1}</span>
          <p className="mt-1 font-extrabold">{s.label}</p>
          {s.active && <p className="mt-1 flex items-center gap-1.5 text-sm text-plasma"><Spinner className="h-3.5 w-3.5 text-plasma" /> {t.merchant.timeline.inProgress}</p>}
          {s.note && <p className="mt-1 text-sm text-ink-muted">{s.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function MerchantHome() {
  const { t } = useI18n();
  const { account } = useSession();
  const toast = useToast();
  const s = useShoppingText();
  // Checks now and then for the admin's answer.
  const { data: shop, loading, error, reload } = useApi(() => shopApi.myShop(), [], 30_000);
  const [fixing, setFixing] = useState(false);

  if (loading) return <PageLoader />;
  if (shop === undefined) return error ? <LoadError retry={reload} /> : null;

  if (!shop) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="hud-label">{t.merchant.openKicker}</p>
        <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{t.merchant.openTitle(account?.name.split(' ')[0] ?? '')}</h1>
        <p className="mt-2 text-ink-muted">{t.merchant.openCopy}</p>
        <div className="panel mt-8 p-6 sm:p-8">
          {/* A shop this browser kept from before shops moved to the server is filled in. */}
          <ShopForm initial={(account && api.oldShop(account.id)) ?? emptyShop()} submitLabel={t.merchant.submit} onSubmit={async (v) => { await shopApi.submitShop(v); toast(t.merchant.submitted); }} />
        </div>
      </div>
    );
  }

  if (shop.status === 'pending') {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="panel-glow cut p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-plasma/15 text-plasma"><Clock className="h-7 w-7" /></span>
            <div>
              <p className="hud-label">{t.merchant.pendingKicker}</p>
              <h1 className="mt-1 font-display text-2xl font-black sm:text-3xl">{t.merchant.pendingTitle(shop.name)}</h1>
              <p className="mt-2 text-ink-muted">{t.merchant.pendingCopy}</p>
            </div>
          </div>
          <div className="mt-8"><StatusTimeline shop={shop} /></div>
        </div>
        <ShopSummary shop={shop} />
      </div>
    );
  }

  if (shop.status === 'rejected') {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="panel border-magenta/40 p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-magenta/15 text-magenta"><AlertTriangle className="h-6 w-6" /></span>
            <div>
              <h1 className="font-display text-2xl font-black">{t.merchant.rejectedTitle}</h1>
              <p className="mt-2 text-ink-muted">{t.merchant.rejectedCopy}</p>
              <p className="mt-3 rounded-xl border border-magenta/30 bg-magenta/10 p-3 font-semibold text-ink">“{shop.rejectionReason}”</p>
            </div>
          </div>
          {!fixing && <button type="button" className="btn-primary mt-6" onClick={() => setFixing(true)}><Pencil className="h-4 w-4" /> {t.merchant.fix}</button>}
        </div>
        {fixing && (
          <div className="panel mt-6 p-6 sm:p-8">
            <ShopForm initial={shop} submitLabel={t.merchant.resubmit} onSubmit={async (v) => { await shopApi.submitShop(v); setFixing(false); toast(t.merchant.submitted); }} />
          </div>
        )}
      </div>
    );
  }

  if (shop.status === 'suspended') {
    return (
      <div>
        <div className="panel border-magenta/40 p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-magenta/15 text-magenta"><AlertTriangle className="h-6 w-6" /></span>
            <div>
              <h1 className="font-display text-2xl font-black">{s.shop.suspendedTitle}</h1>
              <p className="mt-2 text-ink-muted">{s.shop.suspendedCopy}</p>
              <p className="mt-3 rounded-xl border border-magenta/30 bg-magenta/10 p-3 font-semibold text-ink">“{shop.rejectionReason}”</p>
              <p className="mt-3 text-ink-muted">{s.shop.suspendedOrders}</p>
            </div>
          </div>
        </div>
        <OrdersPanel />
        <SalesPanel />
      </div>
    );
  }

  return <Dashboard shop={shop} />;
}

function ShopSummary({ shop }: { shop: Shop }) {
  const { t, lang } = useI18n();
  return (
    <div className="panel mt-6 grid grid-cols-1 gap-6 p-6 sm:grid-cols-[auto_1fr]">
      <div className="h-24 w-24 overflow-hidden rounded-2xl border border-edge bg-deep">{shop.logo ? <img src={shop.logo} alt="" className="h-full w-full object-contain p-2" /> : <span className="grid h-full place-items-center text-4xl">🏪</span>}</div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {[
          [t.merchant.fields.name, shop.name],
          [t.merchant.fields.categories, shop.categories.map((c) => t.categories[c]).join(lang === 'ar' ? '، ' : ', ')],
          [t.merchant.fields.city, `${shop.city}${shop.address ? ` · ${shop.address}` : ''}`],
          [t.merchant.fields.phone, shop.phone],
          [t.merchant.fields.registration, shop.registration],
          [t.merchant.fields.instagram, shop.instagram ? `@${shop.instagram}` : '—'],
        ].map(([k, v]) => (
          <div key={k}><dt className="label">{k}</dt><dd className="font-semibold">{v}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function Dashboard({ shop }: { shop: Shop }) {
  const { t, num, money } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const errorOf = useShopError();
  const { data: items, loading, error, reload } = useApi(() => shopApi.myItems(), []);
  const live = items?.filter((i) => i.active) ?? [];
  const low = items?.filter((i) => i.active && i.stock <= 3) ?? [];
  const value = live.reduce((s, i) => s + i.price * i.stock, 0);

  const toggle = async (item: ShopItem) => {
    try {
      await shopApi.updateItem(item.id, { ...item, active: !item.active });
      toast(item.active ? t.merchant.hidden : t.merchant.shown);
    } catch (e) {
      toast(errorOf(e).text);
    }
  };
  const remove = async (item: ShopItem) => {
    if (!window.confirm(t.merchant.confirmDelete(item.name))) return;
    try {
      await shopApi.deleteItem(item.id);
      toast(t.merchant.deleted);
    } catch (e) {
      toast(errorOf(e).text);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="hud-label flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-mint" /> {t.merchant.verifiedKicker}</p>
          <h1 className="mt-1 font-display text-3xl font-black">{shop.name}</h1>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Link to={`/app/shops/${shop.id}`} className="btn-ghost whitespace-nowrap px-3 sm:px-6"><Store className="h-4 w-4" /> {t.merchant.viewShop}</Link>
          <button type="button" className="btn-primary whitespace-nowrap px-3 sm:px-6" onClick={() => navigate('/merchant/items/new')}><Plus className="h-4 w-4" /> {t.merchant.addItem}</button>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [t.merchant.stats.live, num(live.length)],
          [t.merchant.stats.hidden, num((items?.length ?? 0) - live.length)],
          [t.merchant.stats.low, num(low.length)],
          [t.merchant.stats.value, money(value)],
        ].map(([k, v]) => (
          <div key={k} className="panel p-4"><p className="label">{k}</p><p className="font-display text-xl font-black">{v}</p></div>
        ))}
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted"><Eye className="h-4 w-4 text-cyan" /> {t.merchant.whereShown}</p>

      <OrdersPanel />
      <SalesPanel />

      <section className="mt-8">
        <h2 className="font-display text-xl font-black">{t.merchant.items}</h2>
        {loading ? <PageLoader /> : error && !items ? <LoadError retry={reload} /> : items?.length ? (
          <ul className="mt-4 space-y-2">
            {items.map((i) => (
              <li key={i.id} className={`panel flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:gap-4 ${i.active ? '' : 'opacity-60'}`}>
                <img src={i.images[0]} alt="" className="h-16 w-16 shrink-0 rounded-xl bg-deep object-contain p-1" />
                <div className="min-w-[9rem] flex-1 sm:min-w-0">
                  <p className="truncate font-extrabold">{i.name}</p>
                  <p className="text-sm text-ink-muted">{money(i.price)} · {t.merchant.stockN(num(i.stock))} · {t.categories[i.category]}</p>
                  {!i.active && <p className="text-xs font-bold text-plasma">{t.merchant.hiddenTag}</p>}
                </div>
                <div className="ms-auto flex gap-1.5 sm:ms-0">
                  <button type="button" onClick={() => void toggle(i)} className="grid h-10 w-10 place-items-center rounded-xl border border-edge hover:border-cyan/50" aria-label={i.active ? t.merchant.hide : t.merchant.show}>{i.active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  <Link to={`/merchant/items/${i.id}`} className="grid h-10 w-10 place-items-center rounded-xl border border-edge hover:border-orange/50" aria-label={t.merchant.edit}><Pencil className="h-4 w-4" /></Link>
                  <button type="button" onClick={() => void remove(i)} className="grid h-10 w-10 place-items-center rounded-xl border border-edge hover:border-magenta/50 hover:text-magenta" aria-label={t.common.remove}><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4"><Empty icon={<Package />} title={t.merchant.noItems} copy={t.merchant.noItemsCopy} action={<Link to="/merchant/items/new" className="btn-primary"><Plus className="h-4 w-4" /> {t.merchant.addItem}</Link>} /></div>
        )}
      </section>
    </div>
  );
}

const emptyItem = (): ItemInput => ({ name: '', description: '', price: 0, stock: 1, category: 'figures', images: [], active: true });

export function ItemEditor() {
  const { id } = useParams();
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { data: items, loading } = useApi(() => shopApi.myItems(), []);
  const { data: shop } = useApi(() => shopApi.myShop(), []);
  const existing = id ? items?.find((i) => i.id === id) : undefined;
  if (loading) return <PageLoader />;
  if (id && !existing) return <Empty title={t.common.notFound} action={<Link to="/merchant" className="btn-ghost">{t.common.back}</Link>} />;
  if (shop && shop.status !== 'verified') return <Empty title={t.merchant.notVerified} action={<Link to="/merchant" className="btn-ghost">{t.common.back}</Link>} />;
  return (
    <ItemForm
      key={id ?? 'new'}
      initial={existing ?? emptyItem()}
      title={existing ? t.merchant.editItem : t.merchant.newItem}
      onSave={async (v) => {
        if (existing) await shopApi.updateItem(existing.id, v);
        else await shopApi.createItem(v);
        toast(existing ? t.merchant.itemSaved : t.merchant.itemAdded);
        navigate('/merchant');
      }}
    />
  );
}

function ItemForm({ initial, title, onSave }: { initial: ItemInput; title: string; onSave: (v: ItemInput) => Promise<void> }) {
  const { t } = useI18n();
  const { lang } = useI18n();
  const { data: library } = useApi(() => mangaApi.list({ sort: 'title', limit: 60, lang }).then((r) => r.items), [lang]);
  const errorOf = useShopError();
  const [v, setV] = useState<ItemInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const set = <K extends keyof ItemInput>(k: K, value: ItemInput[K]) => setV((s) => ({ ...s, [k]: value }));
  const err = (f: string) => (error?.field === f ? error.text : undefined);

  const addImages = async (files: FileList | null) => {
    if (!files) return;
    try {
      const added = await Promise.all([...files].slice(0, 4 - v.images.length).map((f) => shrinkImage(f, 900)));
      set('images', [...v.images, ...added]);
    } catch {
      setError({ text: t.profile.photoError, field: 'images' });
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await onSave(v);
    } catch (ex) {
      const problem = errorOf(ex);
      const known = t.merchant.itemErrors[problem.field as keyof typeof t.merchant.itemErrors];
      setError(known ? { text: known, field: problem.field } : { text: problem.text });
    } finally {
      setBusy(false);
    }
  };

  const preview: ShopItem = { ...v, id: 'preview', shopId: '', createdAt: 0, updatedAt: 0, images: v.images.length ? v.images : ['/art/item_chest.png'] };

  return (
    <div>
      <Link to="/merchant" className="text-sm font-bold text-ink-muted hover:text-ink">← {t.merchant.dashboard}</Link>
      <h1 className="mt-2 font-display text-3xl font-black">{title}</h1>
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_280px]">
        <form onSubmit={submit} className="panel space-y-5 p-6" noValidate>
          {error && !error.field && <Alert>{error.text}</Alert>}
          <div>
            <span className="label">{t.merchant.itemFields.images}</span>
            <div className="flex flex-wrap gap-3">
              {v.images.map((src, i) => (
                <div key={i} className="relative h-24 w-24 overflow-hidden rounded-xl border border-edge bg-deep">
                  <img src={src} alt="" className="h-full w-full object-contain p-1" />
                  <button type="button" onClick={() => set('images', v.images.filter((_, j) => j !== i))} className="absolute end-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-void/80" aria-label={t.common.remove}><X className="h-3 w-3" /></button>
                  {i === 0 && <span className="absolute inset-x-0 bottom-0 bg-orange/90 text-center text-[10px] font-extrabold text-void">{t.merchant.mainPhoto}</span>}
                </div>
              ))}
              {v.images.length < 4 && (
                <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-edge text-xs text-ink-dim hover:text-ink">
                  <ImagePlus className="h-5 w-5" /> {t.merchant.upload}
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void addImages(e.target.files)} />
                </label>
              )}
            </div>
            {err('images') && <p className="mt-1.5 text-sm font-semibold text-magenta">{err('images')}</p>}
          </div>
          <Field label={t.merchant.itemFields.name} error={err('name')}><TextInput value={v.name} onChange={(e) => set('name', e.target.value)} invalid={!!err('name')} maxLength={80} /></Field>
          <Field label={t.merchant.itemFields.description}><TextArea value={v.description} onChange={(e) => set('description', e.target.value)} maxLength={800} /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label={t.merchant.itemFields.price} error={err('price')}><TextInput type="number" min={1} step="0.5" value={v.price || ''} onChange={(e) => set('price', Number(e.target.value))} invalid={!!err('price')} dir="ltr" /></Field>
            <Field label={t.merchant.itemFields.stock} error={err('stock')}><TextInput type="number" min={0} step={1} value={v.stock} onChange={(e) => set('stock', Number(e.target.value))} invalid={!!err('stock')} dir="ltr" /></Field>
            <Field label={t.merchant.itemFields.category}>
              <select value={v.category} onChange={(e) => set('category', e.target.value as ItemInput['category'])} className="field">
                {SHOP_CATEGORIES.map((c) => <option key={c} value={c}>{t.categories[c]}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t.merchant.itemFields.anime} hint={t.merchant.itemFields.linkHint}>
              <select value={v.animeId ?? ''} onChange={(e) => set('animeId', e.target.value || undefined)} className="field">
                <option value="">—</option>
                {ANIME.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
            </Field>
            <Field label={t.merchant.itemFields.manga}>
              <select value={v.mangaId ?? ''} onChange={(e) => set('mangaId', e.target.value || undefined)} className="field">
                <option value="">—</option>
                {v.mangaId && !library?.some((m) => m.id === v.mangaId) && <option value={v.mangaId}>{mangaById(v.mangaId)?.title ?? '…'}</option>}
                {library?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} className="h-4 w-4 accent-orange" />
            {t.merchant.itemFields.active}
          </label>
          <div className="flex justify-end gap-3">
            <Link to="/merchant" className="btn-ghost">{t.common.cancel}</Link>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? <Spinner className="text-void" /> : t.common.save}</button>
          </div>
        </form>
        <div>
          <p className="label">{t.merchant.preview}</p>
          <div className="pointer-events-none" inert><ItemCard item={preview} /></div>
        </div>
      </div>
    </div>
  );
}

export function ShopSettings() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { data: shop, loading } = useApi(() => shopApi.myShop(), []);
  if (loading) return <PageLoader />;
  if (!shop || shop.status !== 'verified') {
    return <Empty icon={<Store />} title={t.merchant.notVerified} action={<Link to="/merchant" className="btn-ghost">{t.common.back}</Link>} />;
  }
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-black">{t.merchant.settings}</h1>
      <div className="panel mt-6 p-6 sm:p-8">
        <ShopForm
          editing
          initial={shop}
          submitLabel={t.common.save}
          onSubmit={async (v) => {
            const updated = await shopApi.updateShop(v);
            toast(updated.status === 'pending' ? t.merchant.backToReview : t.merchant.shopSaved);
            navigate('/merchant');
          }}
        />
      </div>
    </div>
  );
}
