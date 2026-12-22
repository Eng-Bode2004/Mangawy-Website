import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { live } from '@/api/live';
import { PageLoader } from '@/components/ui/Feedback';
import { useLive } from '@/hooks/useLive';
import { useSession } from '@/lib/session';
import { markTourSeen, syncTours, tour, useOpenTour, useTourSeen, type TourKind } from '@/lib/tour';

// The drawings load only for people who see a tour.
const Tour = lazy(() => import('./Tour'));

/** How long the page waits to hear from the server whether this account saw the tour. */
const PATIENCE = 4000;

const Cover = () => (
  <div className="fixed inset-0 z-[65] grid place-items-center bg-void">
    <PageLoader />
  </div>
);

/**
 * Around the pages of an area. An account's first visit starts with the `kind`
 * tour, whichever page it lands on; the page itself (an episode, an invite…)
 * opens when the tour ends.
 */
export function TourHost({ kind, children }: { kind: TourKind; children: ReactNode }) {
  const { account } = useSession();
  const server = useLive();
  const replay = useOpenTour();
  const email = account?.email;
  const seen = useTourSeen(kind, email);
  // The page is already in use: a tour that comes now opens over it.
  const [started, setStarted] = useState(false);

  const signedIn = !!email && server.startsWith('in:') && live.email === email;
  const first = signedIn && !seen;
  // This account may have seen it on another device: only the server knows.
  const waiting = !!email && !seen && server === 'loading' && !started;

  useEffect(() => {
    if (signedIn) syncTours(email);
  }, [signedIn, email]);

  useEffect(() => {
    if (server !== 'loading') {
      if (!first) setStarted(true);
      return;
    }
    const t = window.setTimeout(() => setStarted(true), PATIENCE);
    return () => window.clearTimeout(t);
  }, [server, first]);

  // Leaving the area (signing out, Back) closes a replay.
  useEffect(() => () => tour.close(), []);

  const open = replay ?? (first ? kind : null);
  return (
    <>
      {(started || !(first || waiting)) && children}
      {/* Behind the tour too, so the menu does not show through while it fades in. */}
      {(first || waiting) && <Cover />}
      {account && open && (
        <Suspense fallback={null}>
          <Tour
            kind={open}
            name={account.name.trim().split(/\s+/)[0] ?? ''}
            onDone={() => {
              markTourSeen(open, account.email);
              tour.close();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
