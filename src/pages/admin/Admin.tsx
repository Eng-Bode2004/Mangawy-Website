import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Check, Clock, AtSign, LogOut, MapPin, Phone, ShieldCheck, X, XCircle } from 'lucide-react';
import { api, type Shop, type ShopStatus } from '@/api';
import { useI18n } from '@/i18n/I18nProvider';
import { useSignOut } from '@/lib/session';
import { useApi } from '@/hooks/useApi';
import { Logo } from '@/components/ui/Logo';
import { LangToggle } from '@/components/ui/LangToggle';
import { Empty, PageLoader, Spinner, useToast } from '@/components/ui/Feedback';

/** Shop verification for Mangawy admins. */
export function AdminPage() {
  const { t } = useI18n();
  const signOut = useSignOut();
  const [filter, setFilter] = useState<ShopStatus | 'all'>('pending');
  const { data: shops, loading } = useApi(() => api.reviewQueue(), []);
  const count = (s: ShopStatus) => shops?.filter((x) => x.status === s).length ?? 0;
  const list = shops?.filter((s) => filter === 'all' || s.status === filter) ?? [];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo to="/admin" compact />
            <span className="flex items-center gap-1.5 font-hud text-xs uppercase tracking-[0.2em] text-cyan"><ShieldCheck className="h-4 w-4" /> {t.admin.console}</span>
          </div>
          <div className="flex items-center gap-2">
            <LangToggle />
            <button type="button" onClick={() => void signOut()} className="grid h-10 w-10 place-items-center rounded-xl border border-edge text-ink-muted hover:text-magenta" aria-label={t.app.signOut}><LogOut className="h-4 w-4 rtl:-scale-x-100" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <h1 className="font-display text-3xl font-black">{t.admin.title}</h1>
        <p className="mt-1 text-ink-muted">{t.admin.copy}</p>
        <div className="mt-6 flex flex-wrap gap-2" role="tablist">
          {(['pending', 'verified', 'rejected', 'all'] as const).map((f) => (
            <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`chip ${filter === f ? 'chip-on' : ''}`}>
              {t.admin.filters[f]}{f !== 'all' && <span className="rounded-full bg-white/10 px-1.5 text-xs">{count(f)}</span>}
            </button>
          ))}
        </div>
        <div className="mt-6 space-y-4">
          {loading ? <PageLoader /> : list.length ? list.map((s) => <ReviewCard key={s.id} shop={s} />) : <Empty icon={<BadgeCheck />} title={filter === 'pending' ? t.admin.allDone : t.common.noResults} />}
        </div>
      </main>
    </div>
  );
}

function ReviewCard({ shop }: { shop: Shop }) {
  const { t, date, ago } = useI18n();
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const statusChip = {
    pending: <span className="flex items-center gap-1 rounded-full bg-plasma/15 px-2.5 py-1 text-xs font-bold text-plasma"><Clock className="h-3 w-3" /> {t.admin.filters.pending}</span>,
    verified: <span className="flex items-center gap-1 rounded-full bg-mint/15 px-2.5 py-1 text-xs font-bold text-mint"><BadgeCheck className="h-3 w-3" /> {t.admin.filters.verified}</span>,
    rejected: <span className="flex items-center gap-1 rounded-full bg-magenta/15 px-2.5 py-1 text-xs font-bold text-magenta"><XCircle className="h-3 w-3" /> {t.admin.filters.rejected}</span>,
  }[shop.status];

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await fn();
      toast(message);
      setRejecting(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="panel overflow-hidden">
      <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-[auto_1fr_auto]">
        <div className="h-20 w-20 overflow-hidden rounded-2xl border border-edge bg-deep">{shop.logo ? <img src={shop.logo} alt="" className="h-full w-full object-contain p-1.5" /> : <span className="grid h-full place-items-center text-3xl">🏪</span>}</div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold">{shop.name}</h2>
            {statusChip}
          </div>
          <p className="text-ink-muted">{shop.tagline}</p>
          <p className="mt-2 text-sm leading-relaxed">{shop.description}</p>
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            <div className="flex items-center gap-2"><dt className="text-ink-dim">{t.admin.owner}:</dt><dd className="font-semibold">{shop.ownerName}</dd></div>
            <div className="flex items-center gap-2"><dt className="text-ink-dim">{t.merchant.fields.registration}:</dt><dd dir="ltr" className="font-hud font-semibold text-cyan">{shop.registration}</dd></div>
            <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-ink-dim" /><dd>{shop.city}{shop.address ? ` · ${shop.address}` : ''}</dd></div>
            <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-ink-dim" /><dd dir="ltr">{shop.phone}</dd></div>
            {shop.instagram && <div className="flex items-center gap-2"><AtSign className="h-3.5 w-3.5 text-ink-dim" /><dd dir="ltr">@{shop.instagram}</dd></div>}
            <div className="flex items-center gap-2"><dt className="text-ink-dim">{t.admin.submitted}:</dt><dd>{date(shop.submittedAt)} ({ago(shop.submittedAt)})</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5">{shop.categories.map((c) => <span key={c} className="chip text-xs">{t.categories[c]}</span>)}</div>
          {shop.status === 'rejected' && shop.rejectionReason && <p className="mt-3 text-sm text-magenta">{t.admin.reason}: “{shop.rejectionReason}”</p>}
        </div>
        <div className="flex flex-row gap-2 sm:flex-col">
          {shop.status !== 'verified' && (
            <button type="button" disabled={busy} onClick={() => void act(() => api.approveShop(shop.id), t.admin.approved(shop.name))} className="btn-primary px-4 py-2.5 text-xs">
              {busy ? <Spinner className="text-void" /> : <><Check className="h-4 w-4" /> {t.admin.approve}</>}
            </button>
          )}
          {shop.status !== 'rejected' && !rejecting && (
            <button type="button" disabled={busy} onClick={() => setRejecting(true)} className="btn-danger px-4 py-2.5 text-xs"><X className="h-4 w-4" /> {shop.status === 'verified' ? t.admin.revoke : t.admin.reject}</button>
          )}
          {shop.status === 'verified' && <Link to={`/app/shops/${shop.id}`} className="btn-ghost px-4 py-2.5 text-xs">{t.admin.open}</Link>}
        </div>
      </div>
      {rejecting && (
        <div className="border-t border-edge bg-deep/60 p-5">
          <p className="label">{t.admin.reasonLabel}</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {t.admin.presets.map((p) => <button key={p} type="button" className="chip text-xs" onClick={() => setReason(p)}>{p}</button>)}
          </div>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} className="field min-h-[80px]" aria-label={t.admin.reasonLabel} />
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="btn-ghost px-4 py-2 text-xs" onClick={() => setRejecting(false)}>{t.common.cancel}</button>
            <button type="button" disabled={busy || reason.trim().length < 5} className="btn-danger px-4 py-2 text-xs" onClick={() => void act(() => api.rejectShop(shop.id, reason), t.admin.rejected)}>{t.admin.sendReject}</button>
          </div>
        </div>
      )}
    </article>
  );
}
