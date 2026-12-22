import { lazy, Suspense, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { live } from '@/api/live';
import { useLive } from '@/hooks/useLive';
import { useSession } from '@/lib/session';
import { markTourSeen, syncTours, tour, tourSeen, useOpenTour, type TourKind } from '@/lib/tour';

// The drawings load only for people who see a tour.
const Tour = lazy(() => import('./Tour'));

/**
 * Opens `kind` by itself the first time an account reaches `home`. Someone who
 * signed up from an episode or an invite link goes there first; the tour waits
 * until they come home.
 */
export function TourHost({ kind, home }: { kind: TourKind; home: string }) {
  const { account } = useSession();
  const { pathname } = useLocation();
  const server = useLive();
  const open = useOpenTour();
  const email = account?.email;

  useEffect(() => {
    // Not before the server had its say: this account may have seen it on another device.
    if (!email || !server.startsWith('in:') || live.email !== email) return;
    syncTours(email);
    if (pathname === home && !tourSeen(kind, email)) tour.play(kind);
  }, [email, server, pathname, home, kind]);

  // Leaving the area (signing out, Back) closes it.
  useEffect(() => () => tour.close(), []);

  if (!account || open === null) return null;
  return (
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
  );
}
