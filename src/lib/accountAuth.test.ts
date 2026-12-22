// Signing in and up when the real server and the browser's local copy of an
// account disagree, e.g. after an admin deleted the account on the server.
import { beforeEach, describe, expect, it, vi } from 'vitest';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}

/** The server's accounts: email → password, and the shop owners among them. */
let server: Map<string, string>;
let merchants: Set<string>;
let down: boolean;
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

async function load() {
  vi.resetModules();
  return { auth: await import('./accountAuth'), api: (await import('@/api')).api, live: (await import('@/api/live')).live };
}

beforeEach(() => {
  server = new Map();
  merchants = new Set();
  down = false;
  const localStorage = new MemoryStorage();
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', { localStorage, addEventListener: () => undefined });
  vi.stubGlobal('sessionStorage', new MemoryStorage());
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (down) throw new TypeError('offline');
    if (url.endsWith('/auth/oauth/google')) {
      // The test's Google token is the email itself.
      const { idToken, accountType: kind } = JSON.parse(init.body as string);
      const isNewUser = !server.has(idToken);
      if (isNewUser) {
        server.set(idToken, '');
        if (kind === 'MERCHANT') merchants.add(idToken);
      }
      const roles = merchants.has(idToken) ? ['MERCHANT', 'USER'] : ['USER'];
      return reply(200, { accessToken: 'a', refreshToken: 'r', isNewUser, me: { user: { id: idToken, username: 'neo', email: idToken, accountStatus: 'ACTIVE' }, roles } });
    }
    const { email, password, accountType } = JSON.parse((init.body as string) ?? '{}');
    if (url.endsWith('/auth/register') && accountType === 'MERCHANT' && !server.has(email)) merchants.add(email);
    const tokens = { accessToken: 'a', refreshToken: 'r', me: { user: { id: email, username: 'neo', email, accountStatus: 'ACTIVE' }, roles: merchants.has(email) ? ['MERCHANT', 'USER'] : ['USER'] } };
    if (url.endsWith('/auth/register')) {
      if (server.has(email)) return reply(409, { error: { code: 'CONFLICT', message: 'taken', field: 'email' } });
      server.set(email, password);
      return reply(201, tokens);
    }
    if (url.endsWith('/auth/login')) return server.get(email) === password ? reply(200, tokens) : reply(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is wrong.' } });
    return reply(200, {});
  });
});

const EMAIL = 'neo@example.com';

describe('an account an admin deleted', () => {
  it('is not created again by logging in with its old password, and can sign up again', async () => {
    const { auth, api, live } = await load();
    await auth.signUpEverywhere('Neo', EMAIL, 'old-password-1');
    await Promise.all([api.signOut(), live.signOut()]);
    server.delete(EMAIL); // the admin deletes it

    await expect(auth.signInEverywhere(EMAIL, 'old-password-1')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(server.has(EMAIL)).toBe(false);

    const s = await auth.signUpEverywhere('Neo', EMAIL, 'new-password-2');
    expect(s.account.email).toBe(EMAIL);
    expect(server.get(EMAIL)).toBe('new-password-2');
  });

  it('can sign up as a shop owner', async () => {
    const { auth, api, live } = await load();
    await auth.signUpEverywhere('Neo', EMAIL, 'old-password-1');
    await Promise.all([api.signOut(), live.signOut()]);
    server.delete(EMAIL);
    expect((await auth.signUpEverywhere('Neo', EMAIL, 'new-password-2', 'merchant')).account.role).toBe('merchant');
    await Promise.all([api.signOut(), live.signOut()]);
    expect(await auth.signInEverywhere(EMAIL, 'new-password-2')).toMatchObject({ session: { account: { role: 'merchant' } } });
  });

  it('stays deleted when it was a shop owner', async () => {
    const { auth, api, live } = await load();
    await auth.signUpEverywhere('Neo', EMAIL, 'old-password-1', 'merchant');
    await Promise.all([api.signOut(), live.signOut()]);
    server.delete(EMAIL);
    await expect(auth.signInEverywhere(EMAIL, 'old-password-1')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(server.has(EMAIL)).toBe(false);
  });
});

/** A shop owner from before accounts moved to the server. */
async function oldMerchant() {
  const { hashPassword, DB_KEY } = await import('@/api/local');
  const shop = { ownerId: 'old-1', name: 'Neon Figures', categories: ['figures'] };
  localStorage.setItem(DB_KEY, JSON.stringify({
    version: 1,
    accounts: { 'old-1': { account: { id: 'old-1', role: 'merchant', name: 'Neo', email: EMAIL, createdAt: 1 }, salt: 's', passwordHash: await hashPassword('old-password-1', 's') } },
    sessions: {}, progress: {}, shops: { x: shop }, items: { i: { name: 'Zoro' } },
  }));
  return DB_KEY;
}

describe('a shop owner who existed only in this browser', () => {
  it('moves to the server at the next log-in, keeping the shop details', async () => {
    const { auth, api } = await load();
    const key = await oldMerchant();
    expect(await auth.signInEverywhere(EMAIL, 'old-password-1')).toMatchObject({ session: { account: { id: 'old-1', role: 'merchant' } } });
    expect(server.get(EMAIL)).toBe('old-password-1');
    expect(api.oldShop('old-1')).toMatchObject({ name: 'Neon Figures' });
    expect(JSON.parse(localStorage.getItem(key)!).items.i.name).toBe('Zoro');
  });

  it('is refused with a wrong password, or when the email has another account', async () => {
    const { auth } = await load();
    await oldMerchant();
    await expect(auth.signInEverywhere(EMAIL, 'wrong-password')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(server.size).toBe(0);
    server.set(EMAIL, 'someone-elses');
    await expect(auth.signInEverywhere(EMAIL, 'old-password-1')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(server.get(EMAIL)).toBe('someone-elses');
  });
});

describe('signing in', () => {
  it('opens the browser copy while the server is down', async () => {
    const { auth, api } = await load();
    await auth.signUpEverywhere('Neo', EMAIL, 'old-password-1');
    await api.signOut();
    down = true;
    expect(await auth.signInEverywhere(EMAIL, 'old-password-1')).toMatchObject({ session: { account: { email: EMAIL } } });
    await expect(auth.signInEverywhere(EMAIL, 'wrong-password')).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('an otaku who opened a shop elsewhere becomes a shop owner here', async () => {
    const { auth, api } = await load();
    await auth.signUpEverywhere('Neo', EMAIL, 'old-password-1');
    merchants.add(EMAIL);
    await auth.signInEverywhere(EMAIL, 'old-password-1');
    expect((await api.session())!.account.role).toBe('merchant');
  });

  it('the old test accounts are gone', async () => {
    const { auth, api } = await load();
    const { hashPassword, DB_KEY, SESSION_KEY } = await import('@/api/local');
    const email = 'admin@mangawy.test';
    localStorage.setItem(DB_KEY, JSON.stringify({ version: 1, accounts: { a: { account: { id: 'a', role: 'merchant', name: 'Demo', email, createdAt: 1 }, salt: 's', passwordHash: await hashPassword('demo-password', 's') } }, sessions: { t: 'a' }, progress: {} }));
    localStorage.setItem(SESSION_KEY, 't');
    expect(await api.session()).toBeNull();
    await expect(auth.signInEverywhere(email, 'demo-password')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(server.size).toBe(0);
  });
});

describe('Google sign-up', () => {
  it('makes a shop owner from the shop-owner page, without the otaku questions', async () => {
    const { auth } = await load();
    const r = await auth.signInWithGoogle('shop@example.com', 'ar', 'merchant');
    expect(r).toMatchObject({ session: { account: { role: 'merchant' } }, profileNeeded: false });
    expect(merchants.has('shop@example.com')).toBe(true);
  });

  it('makes an otaku by default, who answers the profile questions', async () => {
    const { auth } = await load();
    expect(await auth.signInWithGoogle('fan@example.com', 'ar')).toMatchObject({ session: { account: { role: 'user' } }, profileNeeded: true });
    expect(merchants.has('fan@example.com')).toBe(false);
  });
});
