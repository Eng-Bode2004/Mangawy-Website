// Who has seen the welcome tours. The server remembers it for the account, so
// a second device does not show them again; this browser keeps a copy for when
// the server can't be reached.
import { useSyncExternalStore } from 'react';
import { live } from '@/api/live';

/** For fans (/app) and for shop owners (/merchant). */
export type TourKind = 'fan' | 'shop';

const KEY = 'mangawy_tours_seen';

function readAll(): Record<string, TourKind[]> {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, TourKind[]> | null) ?? {};
  } catch {
    return {};
  }
}

const onServer = () => live.me?.preferences?.toursSeen ?? [];
const here = (email: string) => readAll()[email] ?? [];

export const tourSeen = (kind: TourKind, email: string) => here(email).includes(kind) || onServer().includes(kind);

/** Tells the server too. Failing is fine: `syncTours` tries again at the next visit. */
export function markTourSeen(kind: TourKind, email: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [email]: [...new Set([...here(email), kind])] }));
  } catch {
    // Storage blocked: the server still knows.
  }
  syncTours(email, [kind]);
}

/** Sends what only this browser knows. */
export function syncTours(email: string, kinds = here(email)) {
  if (!live.signedIn || live.email !== email) return;
  for (const kind of kinds) if (!onServer().includes(kind)) void live.tourSeen(kind).catch(() => undefined);
}

// ── Which tour is open ─────────────────────────────────────────────────

let open: TourKind | null = null;
const listeners = new Set<() => void>();

export const tour = {
  play(kind: TourKind) {
    open = kind;
    for (const l of listeners) l();
  },
  close() {
    open = null;
    for (const l of listeners) l();
  },
};

export const useOpenTour = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
  );
