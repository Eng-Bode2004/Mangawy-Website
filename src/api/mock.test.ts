import { beforeEach, describe, expect, it } from 'vitest';
import { MockApi, type KeyValueStorage } from './mock';
import { SEED_ACCOUNTS } from './seed';
import { ApiError, type ItemInput, type ShopInput } from './types';

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const shopInput: ShopInput = {
  name: 'Neon Figures',
  tagline: 'Figures from Cairo',
  description: 'Hand-picked anime figures and collectibles, shipped across Egypt.',
  categories: ['figures'],
  city: 'Cairo',
  address: '1 Tahrir St',
  phone: '+20 100 000 0000',
  registration: 'CR-12345',
};

const itemInput: ItemInput = {
  name: 'Gojo figure',
  description: '25 cm PVC figure',
  price: 1200,
  stock: 3,
  category: 'figures',
  images: ['data:image/webp;base64,AAAA'],
  animeId: 'jjk-tv',
  active: true,
};

async function rejects(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === code);
}

describe('MockApi', () => {
  let storage: MemoryStorage;
  let api: MockApi;

  beforeEach(() => {
    storage = new MemoryStorage();
    api = new MockApi({ storage });
  });

  it('signs up readers and shop owners, and signs them back in', async () => {
    const s = await api.signUp({ name: 'Sam', email: 'Sam@Example.com', password: 'longpassword', role: 'merchant' });
    expect(s.account.role).toBe('merchant');
    expect(s.account.email).toBe('sam@example.com');
    expect((await api.session())?.account.id).toBe(s.account.id);
    await api.signOut();
    expect(await api.session()).toBeNull();
    await rejects(api.signIn('sam@example.com', 'wrong-password'), 'bad_credentials');
    expect((await api.signIn('sam@example.com', 'longpassword')).account.id).toBe(s.account.id);
    await rejects(api.signUp({ name: 'Sam 2', email: 'sam@example.com', password: 'longpassword', role: 'user' }), 'email_taken');
  });

  it('never stores the plain password', async () => {
    await api.signUp({ name: 'Sam', email: 'sam@example.com', password: 'super-secret-1', role: 'user' });
    expect([...storage.map.values()].join()).not.toContain('super-secret-1');
  });

  it('validates sign-up input', async () => {
    await rejects(api.signUp({ name: 'S', email: 'a@b.co', password: 'longpassword', role: 'user' }), 'invalid_input');
    await rejects(api.signUp({ name: 'Sam', email: 'nope', password: 'longpassword', role: 'user' }), 'invalid_input');
    await rejects(api.signUp({ name: 'Sam', email: 'a@b.co', password: 'short', role: 'user' }), 'invalid_input');
    await rejects(api.signUp({ name: 'Sam', email: 'a@b.co', password: 'longpassword', role: 'admin' as 'user' }), 'invalid_input');
  });

  it('runs the whole shop lifecycle: submit, review, items, storefront', async () => {
    await api.signUp({ name: 'Owner', email: 'owner@example.com', password: 'longpassword', role: 'merchant' });
    const shop = await api.submitShop(shopInput);
    expect(shop.status).toBe('pending');

    // Not verified yet: no items, not public.
    await rejects(api.createItem(itemInput), 'shop_not_verified');
    expect((await api.shops()).map((s) => s.id)).not.toContain(shop.id);
    await rejects(api.submitShop(shopInput), 'shop_exists');

    // Admin rejects, owner fixes and resubmits, admin approves.
    await api.signOut();
    await api.signIn(SEED_ACCOUNTS.admin.email, SEED_ACCOUNTS.admin.password);
    expect((await api.reviewQueue('pending')).map((s) => s.id)).toContain(shop.id);
    await rejects(api.rejectShop(shop.id, 'no'), 'invalid_input');
    expect((await api.rejectShop(shop.id, 'Registration number does not match')).status).toBe('rejected');

    await api.signOut();
    await api.signIn('owner@example.com', 'longpassword');
    expect((await api.myShop())?.rejectionReason).toContain('Registration');
    expect((await api.submitShop({ ...shopInput, registration: 'CR-54321' })).status).toBe('pending');

    await api.signOut();
    await api.signIn(SEED_ACCOUNTS.admin.email, SEED_ACCOUNTS.admin.password);
    expect((await api.approveShop(shop.id)).status).toBe('verified');

    // Verified: items go live in the storefront.
    await api.signOut();
    await api.signIn('owner@example.com', 'longpassword');
    const item = await api.createItem(itemInput);
    expect((await api.items({ animeId: 'jjk-tv' })).map((i) => i.id)).toEqual([item.id]);
    expect((await api.shops()).map((s) => s.id)).toContain(shop.id);

    // Hidden items stay out of the storefront.
    await api.updateItem(item.id, { ...itemInput, active: false });
    expect(await api.items({ shopId: shop.id })).toEqual([]);
    expect(await api.myItems()).toHaveLength(1);
    await api.deleteItem(item.id);
    expect(await api.myItems()).toHaveLength(0);
  });

  it('sends a verified shop back to review when its name changes', async () => {
    await api.signIn(SEED_ACCOUNTS.shop.email, SEED_ACCOUNTS.shop.password);
    const shop = (await api.myShop())!;
    expect(shop.status).toBe('verified');
    expect((await api.updateShop({ ...shop, tagline: 'New tagline' })).status).toBe('verified');
    expect((await api.updateShop({ ...shop, name: 'Otaku Corner 2' })).status).toBe('pending');
    expect((await api.shops()).map((s) => s.id)).not.toContain(shop.id);
  });

  it('keeps roles apart', async () => {
    await api.signUp({ name: 'Reader', email: 'reader2@example.com', password: 'longpassword', role: 'user' });
    await rejects(api.myShop(), 'forbidden');
    await rejects(api.reviewQueue(), 'forbidden');
    await api.signIn(SEED_ACCOUNTS.shop.email, SEED_ACCOUNTS.shop.password);
    await rejects(api.approveShop('shop-ink-scrolls'), 'forbidden');
    // A merchant cannot touch another shop's items.
    await api.signOut();
    await api.signIn(SEED_ACCOUNTS.pending.email, SEED_ACCOUNTS.pending.password);
    await rejects(api.deleteItem('item-akatsuki'), 'not_found');
  });

  it('validates items', async () => {
    await api.signIn(SEED_ACCOUNTS.shop.email, SEED_ACCOUNTS.shop.password);
    await rejects(api.createItem({ ...itemInput, price: 0 }), 'invalid_input');
    await rejects(api.createItem({ ...itemInput, images: [] }), 'invalid_input');
    await rejects(api.createItem({ ...itemInput, stock: -1 }), 'invalid_input');
  });

  it('saves progress per account', async () => {
    await api.signUp({ name: 'A', email: 'a@example.com', password: 'longpassword', role: 'user' }).catch(() => undefined);
    await api.signUp({ name: 'Ann', email: 'ann@example.com', password: 'longpassword', role: 'user' });
    const data = await api.loadProgress();
    data.watchlist.push('frieren-tv');
    await api.saveProgress(data);
    expect((await api.loadProgress()).watchlist).toEqual(['frieren-tv']);
    await api.signIn(SEED_ACCOUNTS.reader.email, SEED_ACCOUNTS.reader.password);
    expect((await api.loadProgress()).watchlist).toEqual([]);
  });

  it('reports a full browser storage', async () => {
    await api.signIn(SEED_ACCOUNTS.shop.email, SEED_ACCOUNTS.shop.password);
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    await rejects(api.createItem(itemInput), 'storage_full');
  });
});
