// In-browser stand-in for the Mangawy backend. Everything is kept in
// localStorage, so it only works inside one browser: shops and items saved
// here are not seen by the mobile app until the real backend exists
// (see docs/API.md for the endpoints it must provide).

import { emptyProgress, type ProgressData } from '@/data/progress';
import { seedDatabase } from './seed';
import {
  ApiError,
  SHOP_CATEGORIES,
  type Account,
  type ItemInput,
  type ItemQuery,
  type MangawyApi,
  type Role,
  type Session,
  type Shop,
  type ShopInput,
  type ShopItem,
  type ShopStatus,
} from './types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoredAccount {
  account: Account;
  salt: string;
  passwordHash: string;
}

export interface Database {
  version: 1;
  accounts: Record<string, StoredAccount>;
  sessions: Record<string, string>;
  progress: Record<string, ProgressData>;
  shops: Record<string, Shop>;
  items: Record<string, ShopItem>;
}

const DB_KEY = 'mangawy_db_v1';
const SESSION_KEY = 'mangawy_session';

export const emptyDatabase = (): Database => ({ version: 1, accounts: {}, sessions: {}, progress: {}, shops: {}, items: {} });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9 ()-]{8,18}$/;

export async function hashPassword(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const randomId = () => crypto.randomUUID();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface MockApiOptions {
  storage: KeyValueStorage;
  /** Simulated network delay in ms. */
  latency?: number;
  now?: () => number;
  /** Fill an empty database with the admin account and a sample shop. */
  seed?: boolean;
}

export class MockApi implements MangawyApi {
  private readonly storage: KeyValueStorage;
  private readonly latency: number;
  private readonly now: () => number;
  private readonly seed: boolean;
  private readonly listeners = new Set<() => void>();
  private seeded?: Promise<void>;

  constructor({ storage, latency = 0, now = Date.now, seed = true }: MockApiOptions) {
    this.storage = storage;
    this.latency = latency;
    this.now = now;
    this.seed = seed;
  }

  /** Called after any change (also from other tabs, see `notifyExternalChange`). */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notifyExternalChange() {
    for (const l of this.listeners) l();
  }

  // ── Storage ───────────────────────────────────────────────────────────

  private read(): Database {
    try {
      const raw = this.storage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw) as Database;
    } catch {
      // A damaged database starts over rather than locking everyone out.
    }
    return emptyDatabase();
  }

  private write(db: Database) {
    try {
      this.storage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      throw new ApiError('storage_full', 'Browser storage is full. Use smaller pictures or remove some items.');
    }
    this.notifyExternalChange();
  }

  private async ready(): Promise<Database> {
    if (this.latency) await sleep(this.latency);
    if (this.seed) {
      this.seeded ??= (async () => {
        const db = this.read();
        if (Object.keys(db.accounts).length === 0) {
          await seedDatabase(db, this.now());
          this.write(db);
        }
      })();
      await this.seeded;
    }
    return this.read();
  }

  private token(): string | null {
    try {
      return this.storage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }

  private me(db: Database, roles?: Role[]): StoredAccount {
    const token = this.token();
    const id = token ? db.sessions[token] : undefined;
    const stored = id ? db.accounts[id] : undefined;
    if (!stored) throw new ApiError('unauthorized', 'Please sign in.');
    if (roles && !roles.includes(stored.account.role)) throw new ApiError('forbidden', 'Not allowed for this account.');
    return stored;
  }

  private startSession(db: Database, account: Account): Session {
    const token = randomId();
    db.sessions[token] = account.id;
    this.write(db);
    this.storage.setItem(SESSION_KEY, token);
    return { token, account };
  }

  // ── Accounts ──────────────────────────────────────────────────────────

  async signUp(input: { name: string; email: string; password: string; role: 'user' | 'merchant' }): Promise<Session> {
    const db = await this.ready();
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    if (name.length < 2) throw new ApiError('invalid_input', 'Name is too short.', 'name');
    if (!EMAIL.test(email)) throw new ApiError('invalid_input', 'Email is not valid.', 'email');
    if (input.password.length < 8) throw new ApiError('invalid_input', 'Password needs 8 characters or more.', 'password');
    if (input.role !== 'user' && input.role !== 'merchant') throw new ApiError('invalid_input', 'Unknown account type.', 'role');
    // An otaku account here is only a copy of the real one, which may be gone: opening a shop takes it over.
    const stored = Object.values(db.accounts).find((a) => a.account.email === email);
    if (stored && !(stored.account.role === 'user' && input.role === 'merchant')) throw new ApiError('email_taken', 'This email already has an account.', 'email');
    const salt = randomId();
    const account: Account = { id: stored?.account.id ?? randomId(), role: input.role, name, email, createdAt: this.now(), badge: input.role === 'merchant' ? '🏪' : '👒' };
    db.accounts[account.id] = { account, salt, passwordHash: await hashPassword(input.password, salt) };
    return this.startSession(db, account);
  }

  /**
   * The real Mangawy server has just signed this person in: open the website's
   * local profile for the same email (creating it, or taking the real password
   * over an older local one), so the rest of the site follows the real account.
   */
  async linkLiveAccount(input: { email: string; password: string; name: string }): Promise<Session> {
    const db = await this.ready();
    const email = input.email.trim().toLowerCase();
    const salt = randomId();
    const passwordHash = await hashPassword(input.password, salt);
    const stored = Object.values(db.accounts).find((a) => a.account.email === email);
    if (stored) {
      stored.salt = salt;
      stored.passwordHash = passwordHash;
      return this.startSession(db, stored.account);
    }
    const name = input.name.trim().length >= 2 ? input.name.trim() : email.split('@')[0]!;
    const account: Account = { id: randomId(), role: 'user', name, email, createdAt: this.now(), badge: '👒' };
    db.accounts[account.id] = { account, salt, passwordHash };
    return this.startSession(db, account);
  }

  /** This browser's account with this email and password, without signing in (null when they do not match). */
  async checkPassword(email: string, password: string): Promise<Account | null> {
    const db = await this.ready();
    const stored = Object.values(db.accounts).find((a) => a.account.email === email.trim().toLowerCase());
    return stored && (await hashPassword(password, stored.salt)) === stored.passwordHash ? stored.account : null;
  }

  async signIn(email: string, password: string): Promise<Session> {
    const db = await this.ready();
    const stored = Object.values(db.accounts).find((a) => a.account.email === email.trim().toLowerCase());
    if (!stored || (await hashPassword(password, stored.salt)) !== stored.passwordHash) {
      throw new ApiError('bad_credentials', 'Email or password is wrong.');
    }
    return this.startSession(db, stored.account);
  }

  async signOut(): Promise<void> {
    const db = await this.ready();
    const token = this.token();
    if (token) {
      delete db.sessions[token];
      this.storage.removeItem(SESSION_KEY);
      this.write(db);
    }
  }

  async session(): Promise<Session | null> {
    const db = await this.ready();
    const token = this.token();
    const id = token ? db.sessions[token] : undefined;
    const stored = id ? db.accounts[id] : undefined;
    return token && stored ? { token, account: stored.account } : null;
  }

  async updateProfile(patch: Partial<Pick<Account, 'name' | 'status' | 'badge' | 'photo'>>): Promise<Account> {
    const db = await this.ready();
    const stored = this.me(db);
    if (patch.name !== undefined && patch.name.trim().length < 2) throw new ApiError('invalid_input', 'Name is too short.', 'name');
    stored.account = { ...stored.account, ...patch, name: (patch.name ?? stored.account.name).trim() };
    for (const shop of Object.values(db.shops)) if (shop.ownerId === stored.account.id) shop.ownerName = stored.account.name;
    this.write(db);
    return stored.account;
  }

  // ── Progress ──────────────────────────────────────────────────────────

  async loadProgress(): Promise<ProgressData> {
    const db = await this.ready();
    const { account } = this.me(db);
    return db.progress[account.id] ?? emptyProgress();
  }

  async saveProgress(data: ProgressData): Promise<void> {
    const db = this.read();
    const { account } = this.me(db);
    db.progress[account.id] = data;
    this.write(db);
  }

  // ── Shops ─────────────────────────────────────────────────────────────

  private validShop(input: ShopInput): ShopInput {
    const clean: ShopInput = {
      ...input,
      name: input.name.trim(),
      tagline: input.tagline.trim(),
      description: input.description.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
      phone: input.phone.trim(),
      registration: input.registration.trim(),
      instagram: input.instagram?.trim().replace(/^@/, '') || undefined,
      categories: [...new Set(input.categories)].filter((c) => SHOP_CATEGORIES.includes(c)),
    };
    if (clean.name.length < 2) throw new ApiError('invalid_input', 'Shop name is too short.', 'name');
    if (clean.description.length < 20) throw new ApiError('invalid_input', 'Describe the shop in at least 20 characters.', 'description');
    if (!clean.categories.length) throw new ApiError('invalid_input', 'Pick at least one category.', 'categories');
    if (clean.city.length < 2) throw new ApiError('invalid_input', 'City is required.', 'city');
    if (!PHONE.test(clean.phone)) throw new ApiError('invalid_input', 'Phone number is not valid.', 'phone');
    if (clean.registration.length < 4) throw new ApiError('invalid_input', 'Commercial registration number is required.', 'registration');
    return clean;
  }

  async myShop(): Promise<Shop | null> {
    const db = await this.ready();
    const { account } = this.me(db, ['merchant']);
    return Object.values(db.shops).find((s) => s.ownerId === account.id) ?? null;
  }

  async submitShop(input: ShopInput): Promise<Shop> {
    const db = await this.ready();
    const { account } = this.me(db, ['merchant']);
    const clean = this.validShop(input);
    const existing = Object.values(db.shops).find((s) => s.ownerId === account.id);
    if (existing && existing.status !== 'rejected') throw new ApiError('shop_exists', 'You already have a shop.');
    const t = this.now();
    const shop: Shop = {
      ...clean,
      id: existing?.id ?? randomId(),
      ownerId: account.id,
      ownerName: account.name,
      status: 'pending',
      submittedAt: t,
      createdAt: existing?.createdAt ?? t,
      updatedAt: t,
    };
    db.shops[shop.id] = shop;
    this.write(db);
    return shop;
  }

  async updateShop(input: ShopInput): Promise<Shop> {
    const db = await this.ready();
    const { account } = this.me(db, ['merchant']);
    const shop = Object.values(db.shops).find((s) => s.ownerId === account.id);
    if (!shop) throw new ApiError('not_found', 'You have no shop yet.');
    if (shop.status !== 'verified') throw new ApiError('shop_not_verified', 'Wait for the review before editing.');
    const clean = this.validShop(input);
    // Changing who the shop legally is needs a new check by the admin.
    const needsReview = clean.name !== shop.name || clean.registration !== shop.registration;
    const t = this.now();
    Object.assign(shop, clean, { updatedAt: t }, needsReview ? { status: 'pending' as ShopStatus, submittedAt: t, reviewedAt: undefined } : {});
    this.write(db);
    return shop;
  }

  // ── Items ─────────────────────────────────────────────────────────────

  private validItem(input: ItemInput): ItemInput {
    const clean: ItemInput = {
      ...input,
      name: input.name.trim(),
      description: input.description.trim(),
      price: Math.round(Number(input.price) * 100) / 100,
      stock: Math.floor(Number(input.stock)),
      images: input.images.filter(Boolean).slice(0, 4),
      animeId: input.animeId || undefined,
      mangaId: input.mangaId || undefined,
    };
    if (clean.name.length < 2) throw new ApiError('invalid_input', 'Item name is too short.', 'name');
    if (!(clean.price > 0)) throw new ApiError('invalid_input', 'Price must be more than 0.', 'price');
    if (!(clean.stock >= 0)) throw new ApiError('invalid_input', 'Stock cannot be negative.', 'stock');
    if (!SHOP_CATEGORIES.includes(clean.category)) throw new ApiError('invalid_input', 'Pick a category.', 'category');
    if (!clean.images.length) throw new ApiError('invalid_input', 'Add at least one photo.', 'images');
    return clean;
  }

  private verifiedShopOf(db: Database): Shop {
    const { account } = this.me(db, ['merchant']);
    const shop = Object.values(db.shops).find((s) => s.ownerId === account.id);
    if (!shop) throw new ApiError('not_found', 'You have no shop yet.');
    if (shop.status !== 'verified') throw new ApiError('shop_not_verified', 'Your shop must be verified before you add items.');
    return shop;
  }

  async myItems(): Promise<ShopItem[]> {
    const db = await this.ready();
    const { account } = this.me(db, ['merchant']);
    const shop = Object.values(db.shops).find((s) => s.ownerId === account.id);
    if (!shop) return [];
    return Object.values(db.items).filter((i) => i.shopId === shop.id).sort((a, b) => b.createdAt - a.createdAt);
  }

  async createItem(input: ItemInput): Promise<ShopItem> {
    const db = await this.ready();
    const shop = this.verifiedShopOf(db);
    const t = this.now();
    const item: ShopItem = { ...this.validItem(input), id: randomId(), shopId: shop.id, createdAt: t, updatedAt: t };
    db.items[item.id] = item;
    this.write(db);
    return item;
  }

  async updateItem(id: string, input: ItemInput): Promise<ShopItem> {
    const db = await this.ready();
    const shop = this.verifiedShopOf(db);
    const item = db.items[id];
    if (!item || item.shopId !== shop.id) throw new ApiError('not_found', 'Item not found.');
    Object.assign(item, this.validItem(input), { updatedAt: this.now() });
    this.write(db);
    return item;
  }

  async deleteItem(id: string): Promise<void> {
    const db = await this.ready();
    const { account } = this.me(db, ['merchant']);
    const item = db.items[id];
    if (!item || db.shops[item.shopId]?.ownerId !== account.id) throw new ApiError('not_found', 'Item not found.');
    delete db.items[id];
    this.write(db);
  }

  // ── Public storefront ─────────────────────────────────────────────────

  async shops(): Promise<Shop[]> {
    const db = await this.ready();
    return Object.values(db.shops).filter((s) => s.status === 'verified').sort((a, b) => a.name.localeCompare(b.name));
  }

  async shop(id: string): Promise<Shop> {
    const db = await this.ready();
    const shop = db.shops[id];
    if (!shop || shop.status !== 'verified') throw new ApiError('not_found', 'Shop not found.');
    return shop;
  }

  async items(query: ItemQuery = {}): Promise<ShopItem[]> {
    const db = await this.ready();
    const q = query.search?.trim().toLowerCase();
    return Object.values(db.items)
      .filter((i) => i.active && db.shops[i.shopId]?.status === 'verified')
      .filter((i) => !query.shopId || i.shopId === query.shopId)
      .filter((i) => !query.category || i.category === query.category)
      .filter((i) => !query.animeId || i.animeId === query.animeId)
      .filter((i) => !query.mangaId || i.mangaId === query.mangaId)
      .filter((i) => !q || `${i.name} ${i.description} ${db.shops[i.shopId].name}`.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async item(id: string): Promise<{ item: ShopItem; shop: Shop }> {
    const db = await this.ready();
    const item = db.items[id];
    const shop = item ? db.shops[item.shopId] : undefined;
    if (!item || !shop || !item.active || shop.status !== 'verified') throw new ApiError('not_found', 'Item not found.');
    return { item, shop };
  }

  // ── Admin ─────────────────────────────────────────────────────────────

  async reviewQueue(status?: ShopStatus): Promise<Shop[]> {
    const db = await this.ready();
    this.me(db, ['admin']);
    return Object.values(db.shops)
      .filter((s) => !status || s.status === status)
      .sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || a.submittedAt - b.submittedAt);
  }

  async approveShop(id: string): Promise<Shop> {
    const db = await this.ready();
    this.me(db, ['admin']);
    const shop = db.shops[id];
    if (!shop) throw new ApiError('not_found', 'Shop not found.');
    Object.assign(shop, { status: 'verified' as ShopStatus, rejectionReason: undefined, reviewedAt: this.now() });
    this.write(db);
    return shop;
  }

  async rejectShop(id: string, reason: string): Promise<Shop> {
    const db = await this.ready();
    this.me(db, ['admin']);
    const shop = db.shops[id];
    if (!shop) throw new ApiError('not_found', 'Shop not found.');
    if (reason.trim().length < 5) throw new ApiError('invalid_input', 'Tell the owner why, in a few words.', 'reason');
    Object.assign(shop, { status: 'rejected' as ShopStatus, rejectionReason: reason.trim(), reviewedAt: this.now() });
    this.write(db);
    return shop;
  }
}
