// The signed-in player's Arena numbers, shared by the menu, Home, Profile and the Arena.
import { useEffect, useSyncExternalStore } from 'react';
import type { ChatEvent } from '@/api/community';
import { arenaApi, type ArenaMe } from '@/api/arena';
import { live } from '@/api/live';
import { useLive } from '@/hooks/useLive';
import { community } from './community';

/** Older than this, it is asked for again when a page needs it. */
const FRESH_MS = 20_000;

class ArenaStore {
  me: ArenaMe | null = null;
  failed = false;
  private owner = '';
  private at = 0;
  private loading: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  /** Changes with every update, for useSyncExternalStore. */
  version = 0;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  private set(patch: Partial<Pick<ArenaStore, 'me' | 'failed'>>) {
    Object.assign(this, patch);
    this.version++;
    for (const l of this.listeners) l();
  }

  /** Loads again now. Requests at the same moment share one. */
  refresh = (): Promise<void> => {
    const id = live.me?.user.id ?? '';
    if (id !== this.owner) {
      this.owner = id;
      this.loading = null;
      this.set({ me: null, failed: false });
    }
    if (!id) return Promise.resolve();
    const run = (this.loading ??= arenaApi
      .me()
      .then(
        (me) => {
          if (this.owner !== id) return;
          this.at = Date.now();
          this.set({ me, failed: false });
        },
        () => void (this.owner === id && this.set({ failed: !this.me })),
      )
      .finally(() => {
        if (this.loading === run) this.loading = null;
      }));
    return run;
  };

  ensure() {
    if (this.owner !== (live.me?.user.id ?? '') || Date.now() - this.at > FRESH_MS) void this.refresh();
  }
}
export const arena = new ArenaStore();

/** null until loaded, and for someone not signed in on the server. */
export function useArena() {
  const state = useLive();
  useSyncExternalStore(arena.subscribe, () => arena.version);
  useEffect(() => arena.ensure(), [state]);
  return { me: state.startsWith('in:') ? arena.me : null, failed: arena.failed, refresh: arena.refresh };
}

export type ArenaEvent = Extract<ChatEvent, { type: 'arena' }>;
/** Calls `on` when something happens in one of the player's duels (`null`: news may have been missed). */
export function useArenaEvents(on: (e: ArenaEvent | null) => void) {
  useEffect(() => community.onEvent((e) => (e.type === 'arena' ? on(e) : e.type === 'ready' ? on(null) : undefined)), [on]);
}

export const duelLink = (id: string) => `${location.origin}/app/arena/duel/${id}`;

/** Every day from the first one to today, with what was done on it. */
export function calendarDays({ from, today, days }: ArenaMe['activity']) {
  const n = new Map(days.map((d) => [d.day, d.n]));
  const out: { day: string; n: number }[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); out.length < 84; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (day > today) break;
    out.push({ day, n: n.get(day) ?? 0 });
  }
  return out;
}
