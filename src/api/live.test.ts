// Staying signed in: only the server's "no" ends a sign-in, and tabs share it.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'mangawy_live_refresh';
const me = { user: { id: 'u1', username: 'neo', email: 'neo@example.com', accountStatus: 'ACTIVE' }, roles: ['USER'] };
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

let stored: Map<string, string>;
/** The refresh token the server accepts; using it replaces it. */
let current: string;
let refusal: number;
let mode: 'up' | 'offline' | 'restarting' | 'me-fails';

/** A browser tab: its own page, the same storage. */
async function tab() {
  vi.resetModules();
  return (await import('./live')).live;
}

beforeEach(() => {
  stored = new Map([[KEY, 'r1']]);
  current = 'r1';
  mode = 'up';
  refusal = 401;
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v), removeItem: (k: string) => void stored.delete(k) });
  let queue: Promise<unknown> = Promise.resolve();
  vi.stubGlobal('navigator', { locks: { request: (_: string, run: () => Promise<unknown>) => (queue = queue.then(run)) } });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (mode === 'offline') throw new TypeError('offline');
    if (mode === 'restarting') return reply(502);
    if (url.endsWith('/auth/refresh')) {
      const { refreshToken } = JSON.parse(init.body as string);
      await Promise.resolve();
      if (refreshToken !== current) return reply(refusal, { error: { code: 'INVALID_TOKEN', message: 'Please sign in again.' } });
      current = `r${Number(current.slice(1)) + 1}`;
      return reply(200, { accessToken: `a-${current}`, refreshToken: current });
    }
    if (url.endsWith('/me')) return mode === 'me-fails' ? reply(503) : reply(200, me);
    return reply(200);
  });
});

describe('the stored sign-in', () => {
  it('survives several tabs opening at the same moment', async () => {
    const tabs = [await tab(), await tab(), await tab()];
    await Promise.all(tabs.map((t) => t.restore()));
    expect(tabs.map((t) => t.signedIn)).toEqual([true, true, true]);
    expect(stored.get(KEY)).toBe(current);
  });

  it.each(['offline', 'restarting', 'me-fails'] as const)('is kept while the server is %s, and works again afterwards', async (how) => {
    mode = how;
    const live = await tab();
    await live.restore();
    expect(live).toMatchObject({ ready: true, offline: true, signedIn: false });
    expect(stored.has(KEY)).toBe(true);
    mode = 'up';
    await live.restore();
    expect(live).toMatchObject({ offline: false, signedIn: true });
  });

  it.each([400, 401, 403])('ends when the server refuses it (%i)', async (status) => {
    refusal = status;
    current = 'r9';
    const live = await tab();
    await live.restore();
    expect(live).toMatchObject({ ready: true, offline: false, signedIn: false });
    expect(stored.has(KEY)).toBe(false);
  });
});

describe('the page to come back to', () => {
  it('is kept only when it is on this website', async () => {
    vi.stubGlobal('window', { localStorage, addEventListener: () => undefined });
    const { nextPage, withNext } = await import('@/lib/session');
    const at = (next: string) => new URLSearchParams({ next });
    expect(nextPage(at('/app/title/1/2'))).toBe('/app/title/1/2');
    expect(withNext('/welcome', at('/app/title/1'))).toBe('/welcome?next=%2Fapp%2Ftitle%2F1');
    for (const bad of ['//evil.example', 'https://evil.example', '/login', '/apple']) expect(nextPage(at(bad))).toBeNull();
    expect(withNext('/signup', new URLSearchParams())).toBe('/signup');
  });
});
