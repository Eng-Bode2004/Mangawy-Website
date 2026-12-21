// Signing in and up when the real server and the browser's local copy of an
// account disagree, e.g. after an admin deleted the account on the server.
import { beforeEach, describe, expect, it, vi } from 'vitest';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}

/** The server's accounts: email → password. */
let server: Map<string, string>;
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

async function load() {
  vi.resetModules();
  return { auth: await import('./accountAuth'), api: (await import('@/api')).api, live: (await import('@/api/live')).live };
}

beforeEach(() => {
  server = new Map();
  const localStorage = new MemoryStorage();
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', { localStorage, addEventListener: () => undefined });
  vi.stubGlobal('sessionStorage', new MemoryStorage());
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const { email, password } = JSON.parse((init.body as string) ?? '{}');
    const tokens = { accessToken: 'a', refreshToken: 'r', me: { user: { id: email, username: 'neo', email, accountStatus: 'ACTIVE' }, roles: ['USER'] } };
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
    await expect(auth.signInForStreaming(EMAIL, 'old-password-1')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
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
    expect((await api.signUp({ name: 'Neo', email: EMAIL, password: 'new-password-2', role: 'merchant' })).account.role).toBe('merchant');
    // A shop account lives on the website only: it signs in without the server.
    expect(await auth.signInEverywhere(EMAIL, 'new-password-2')).toMatchObject({ session: { account: { role: 'merchant' } } });
  });
});

describe('signing in', () => {
  it('the demo accounts work and are not created on the server', async () => {
    const { auth } = await load();
    const { SEED_ACCOUNTS } = await import('@/api/seed');
    expect(await auth.signInEverywhere(SEED_ACCOUNTS.reader.email, SEED_ACCOUNTS.reader.password)).toMatchObject({ session: { account: { role: 'user' } } });
    expect(server.size).toBe(0);
  });
});
