// What the website keeps in this browser for the signed-in person: a copy of
// the account (name, photo, badge) and the watch / read progress. The account
// itself, shops, products and orders live on the Mangawy server.

import { emptyProgress, type ProgressData } from '@/data/progress';
import { ApiError, type Account, type AccountApi, type Role, type Session, type ShopInput } from './types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoredAccount {
  account: Account;
  salt: string;
  passwordHash: string;
  /** The account is on the server (or was, before it was deleted there). */
  onServer?: boolean;
}

export interface Database {
  version: 1;
  accounts: Record<string, StoredAccount>;
  sessions: Record<string, string>;
  progress: Record<string, ProgressData>;
  /** Shops from before they moved to the server; sent there at the owner's next log-in. */
  shops?: Record<string, ShopInput & { ownerId: string }>;
}

export const DB_KEY = 'mangawy_db_v1';
export const SESSION_KEY = 'mangawy_session';

export const emptyDatabase = (): Database => ({ version: 1, accounts: {}, sessions: {}, progress: {} });

/** Test accounts older versions of the website put in every browser. */
const isDemo = (email: string) => email.endsWith('@mangawy.test');

export async function hashPassword(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const randomId = () => crypto.randomUUID();
const clean = (email: string) => email.trim().toLowerCase();

export class LocalAccounts implements AccountApi {
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly now: () => number = Date.now,
  ) {}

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
      throw new ApiError('storage_full', 'Browser storage is full. Use a smaller picture.');
    }
    this.notifyExternalChange();
  }

  private token(): string | null {
    try {
      return this.storage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }

  private find(db: Database, email: string) {
    return isDemo(clean(email)) ? undefined : Object.values(db.accounts).find((a) => a.account.email === clean(email));
  }

  private me(db: Database): StoredAccount {
    const token = this.token();
    const stored = token ? db.accounts[db.sessions[token] ?? ''] : undefined;
    if (!stored) throw new ApiError('unauthorized', 'Please sign in.');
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

  /**
   * The server has just signed this person in: open the browser's profile for
   * the same email (creating it, or taking the real password over an older one).
   */
  async linkLiveAccount(input: { email: string; password: string; name: string; role: Role }): Promise<Session> {
    const email = clean(input.email);
    const salt = randomId();
    const passwordHash = await hashPassword(input.password, salt);
    const db = this.read();
    const stored = this.find(db, email);
    if (stored) {
      stored.account = { ...stored.account, role: input.role };
      Object.assign(stored, { salt, passwordHash, onServer: true });
      return this.startSession(db, stored.account);
    }
    const name = input.name.trim().length >= 2 ? input.name.trim() : email.split('@')[0]!;
    const account: Account = { id: randomId(), role: input.role, name, email, createdAt: this.now(), badge: { merchant: '🏪', creator: '🎬', user: '👒' }[input.role] };
    db.accounts[account.id] = { account, salt, passwordHash, onServer: true };
    return this.startSession(db, account);
  }

  /** This browser's account with this email and password, without signing in (null when they do not match). */
  async checkPassword(email: string, password: string): Promise<{ account: Account; onServer: boolean } | null> {
    const stored = this.find(this.read(), email);
    return stored && (await hashPassword(password, stored.salt)) === stored.passwordHash ? { account: stored.account, onServer: !!stored.onServer } : null;
  }

  async signIn(email: string, password: string): Promise<Session> {
    const found = await this.checkPassword(email, password);
    if (!found) throw new ApiError('bad_credentials', 'Email or password is wrong.');
    return this.startSession(this.read(), found.account);
  }

  async signOut(): Promise<void> {
    const db = this.read();
    const token = this.token();
    if (token) {
      delete db.sessions[token];
      this.storage.removeItem(SESSION_KEY);
      this.write(db);
    }
  }

  async session(): Promise<Session | null> {
    const db = this.read();
    const token = this.token();
    const stored = token ? db.accounts[db.sessions[token] ?? ''] : undefined;
    return token && stored && !isDemo(stored.account.email) ? { token, account: stored.account } : null;
  }

  /** The server says what kind of account this is (it can change: an otaku opens a shop). */
  async setRole(role: Role): Promise<void> {
    const db = this.read();
    const stored = this.me(db);
    if (stored.account.role === role) return;
    stored.account = { ...stored.account, role };
    this.write(db);
  }

  async updateProfile(patch: Partial<Pick<Account, 'name' | 'status' | 'badge' | 'photo'>>): Promise<Account> {
    const db = this.read();
    const stored = this.me(db);
    if (patch.name !== undefined && patch.name.trim().length < 2) throw new ApiError('invalid_input', 'Name is too short.', 'name');
    stored.account = { ...stored.account, ...patch, name: (patch.name ?? stored.account.name).trim() };
    this.write(db);
    return stored.account;
  }

  /** The shop this browser kept for an account before shops moved to the server. */
  oldShop(accountId: string): ShopInput | null {
    return Object.values(this.read().shops ?? {}).find((s) => s.ownerId === accountId) ?? null;
  }

  // ── Progress ──────────────────────────────────────────────────────────

  async loadProgress(): Promise<ProgressData> {
    const db = this.read();
    return db.progress[this.me(db).account.id] ?? emptyProgress();
  }

  async saveProgress(data: ProgressData): Promise<void> {
    const db = this.read();
    db.progress[this.me(db).account.id] = data;
    this.write(db);
  }
}
