// Who has seen the welcome tours. The server remembers it for the account, so
// a second device does not show them again; this browser keeps a copy for when
// the server can't be reached.
import { useSyncExternalStore } from 'react';
import { live } from '@/api/live';

/** For fans (/app) and for shop owners (/merchant). */
export type TourKind = 'fan' | 'shop';

const KEY = 'mangawy_tours_seen';
/** The same for this visit, in case the browser blocks storage. */
let visit: Record<string, TourKind[]> = {};
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

function readAll(): Record<string, TourKind[]> {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, TourKind[]> | null) ?? {};
  } catch {
    return {};
  }
}

const onServer = () => live.me?.preferences?.toursSeen ?? [];
const here = (email: string) => [...new Set([...(readAll()[email] ?? []), ...(visit[email] ?? [])])];

function remember(email: string, kinds: TourKind[]) {
  visit = { ...visit, [email]: kinds };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [email]: kinds }));
  } catch {
    // Storage blocked: the server still knows.
  }
  emit();
}

export const tourSeen = (kind: TourKind, email: string) => here(email).includes(kind) || onServer().includes(kind);

/** Tells the server too. Failing is fine: `syncTours` tries again at the next visit. */
export function markTourSeen(kind: TourKind, email: string) {
  remember(email, [...new Set([...here(email), kind])]);
  syncTours(email, [kind]);
}

/** A new account: an older one with this email (deleted since) may have seen them here. */
export const forgetTours = (email: string) => remember(email, []);

/** Sends what only this browser knows, and keeps what only the server knew. */
export function syncTours(email: string, kinds = here(email)) {
  if (!live.signedIn || live.email !== email) return;
  for (const kind of kinds) if (!onServer().includes(kind)) void live.tourSeen(kind).catch(() => undefined);
  const known = here(email);
  const missing = (['fan', 'shop'] as const).filter((k) => onServer().includes(k) && !known.includes(k));
  if (missing.length) remember(email, [...known, ...missing]);
}

/** `tourSeen`, following changes. */
export const useTourSeen = (kind: TourKind, email: string | undefined) =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      const off = live.subscribe(l);
      return () => {
        listeners.delete(l);
        off();
      };
    },
    () => !!email && tourSeen(kind, email),
  );

// ── Which tour is being played again ─────────────────────────────────────────────────

let open: TourKind | null = null;

export const tour = {
  play(kind: TourKind) {
    open = kind;
    emit();
  },
  close() {
    open = null;
    emit();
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
