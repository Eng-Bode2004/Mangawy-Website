import { RefreshCw, UserRound } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import type { OrderStatus } from '@/api';
import { live, LiveError } from '@/api/live';
import { useLive } from '@/hooks/useLive';
import { useI18n } from '@/i18n/I18nProvider';
import { useShoppingText } from '@/i18n/shopping';
import { useSession } from '@/lib/session';
import { Empty, PageLoader } from '@/components/ui/Feedback';

/** What to tell the person about a failed shop request, and the form field to blame. */
export function useShopError() {
  const { t } = useI18n();
  const s = useShoppingText();
  return (e: unknown): { text: string; field?: string } => {
    if (!(e instanceof LiveError)) return { text: t.common.error };
    const texts: Record<string, string> = s.errors;
    const text = texts[String(e.details?.reason)] ?? texts[e.code] ?? (e.code === 'CONFLICT' ? s.errors.CHANGED : t.common.error);
    return { text, field: e.field?.split('.')[0] };
  };
}

/**
 * Pages that need the account on the server. Someone signed in only in this
 * browser (an older account, or an expired session) logs in once more: signing
 * out sends them to the log-in page and back here.
 */
export function NeedsAccount({ children }: { children: ReactNode }) {
  const s = useShoppingText();
  const { signOut } = useSession();
  const state = useLive();
  // The server is restarting or the connection dropped: keep trying, the sign-in is still good.
  useEffect(() => {
    if (state !== 'offline') return;
    const id = window.setInterval(() => void live.restore(), 5000);
    return () => window.clearInterval(id);
  }, [state]);
  if (state === 'loading') return <PageLoader />;
  if (state === 'offline') return <LoadError retry={() => live.restore()} />;
  if (state === 'out') {
    return <Empty icon={<UserRound />} title={s.again.title} copy={s.again.copy} action={<button type="button" className="btn-primary" onClick={() => void signOut()}>{s.again.button}</button>} />;
  }
  return <>{children}</>;
}

export function LoadError({ retry }: { retry: () => unknown }) {
  const s = useShoppingText();
  return <Empty title={s.loadError.title} copy={s.loadError.copy} action={<button type="button" className="btn-ghost" onClick={() => void retry()}><RefreshCw className="h-4 w-4" /> {s.loadError.button}</button>} />;
}

const TONE: Record<OrderStatus, string> = {
  new: 'border-plasma/50 bg-plasma/10 text-plasma',
  confirmed: 'border-cyan/40 bg-cyan/10 text-cyan',
  shipped: 'border-orange/40 bg-orange/10 text-orange',
  delivered: 'border-mint/40 bg-mint/10 text-mint',
  cancelled: 'border-edge bg-white/5 text-ink-dim',
};

export function OrderBadge({ status }: { status: OrderStatus }) {
  const s = useShoppingText();
  return <span className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-extrabold ${TONE[status]}`}>{s.status[status]}</span>;
}
