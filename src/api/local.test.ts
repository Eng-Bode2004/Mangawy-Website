import { beforeEach, describe, expect, it } from 'vitest';
import { emptyProgress } from '@/data/progress';
import { LocalAccounts, type KeyValueStorage } from './local';

class MemoryStorage implements KeyValueStorage {
  m = new Map<string, string>();
  full = false;
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => {
    if (this.full) throw new Error('quota');
    this.m.set(k, v);
  };
  removeItem = (k: string) => void this.m.delete(k);
}

let storage: MemoryStorage;
let api: LocalAccounts;
const neo = { email: 'Neo@Example.com', password: 'secret-pass-1', name: 'Neo', role: 'user' as const };

beforeEach(() => {
  storage = new MemoryStorage();
  api = new LocalAccounts(storage);
});

describe('the browser copy of an account', () => {
  it('never stores the plain password', async () => {
    await api.linkLiveAccount(neo);
    expect([...storage.m.values()].join()).not.toContain(neo.password);
  });

  it('keeps its profile when the server signs the same email in again', async () => {
    const first = await api.linkLiveAccount(neo);
    await api.updateProfile({ status: 'Watching' });
    const again = await api.linkLiveAccount({ ...neo, email: 'neo@example.com', password: 'new-pass-22', role: 'merchant' });
    expect(again.account).toMatchObject({ id: first.account.id, status: 'Watching', role: 'merchant' });
    expect(await api.checkPassword(neo.email, neo.password)).toBeNull();
  });

  it('saves progress per account', async () => {
    await api.linkLiveAccount(neo);
    await api.saveProgress({ ...emptyProgress(), watchlist: ['x'] });
    await api.linkLiveAccount({ ...neo, email: 'other@example.com' });
    expect((await api.loadProgress()).watchlist).toEqual([]);
    await api.linkLiveAccount(neo);
    expect((await api.loadProgress()).watchlist).toEqual(['x']);
  });

  it('reports a full browser storage', async () => {
    await api.linkLiveAccount(neo);
    storage.full = true;
    await expect(api.updateProfile({ name: 'Neo 2' })).rejects.toMatchObject({ code: 'storage_full' });
  });
});
