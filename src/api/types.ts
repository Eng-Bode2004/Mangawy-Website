// The Mangawy API as the website uses it. `MockApi` implements it in the
// browser until the backend exists; the same shapes are documented as REST
// endpoints in docs/API.md so the backend and the mobile app can share them.

import type { ProgressData } from '@/data/progress';

export type Role = 'user' | 'merchant' | 'admin';

export interface Account {
  id: string;
  role: Role;
  name: string;
  email: string;
  createdAt: number;
  /** Short status line on the profile. */
  status?: string;
  /** Emoji badge shown next to the name. */
  badge?: string;
  /** Profile photo as a data URL (an uploaded file URL on the backend). */
  photo?: string;
}

export interface Session {
  token: string;
  account: Account;
}

export type ShopStatus = 'pending' | 'verified' | 'rejected';

export type ShopCategory = 'figures' | 'manga' | 'apparel' | 'posters' | 'cosplay' | 'accessories' | 'collectibles' | 'games';
export const SHOP_CATEGORIES: ShopCategory[] = ['figures', 'manga', 'apparel', 'posters', 'cosplay', 'accessories', 'collectibles', 'games'];

/** What a merchant fills in to open (or fix) a shop. */
export interface ShopInput {
  name: string;
  tagline: string;
  description: string;
  categories: ShopCategory[];
  city: string;
  address: string;
  phone: string;
  /** Commercial registration number, checked by the admin. */
  registration: string;
  instagram?: string;
  logo?: string;
  banner?: string;
}

export interface Shop extends ShopInput {
  id: string;
  ownerId: string;
  ownerName: string;
  status: ShopStatus;
  rejectionReason?: string;
  submittedAt: number;
  reviewedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ItemInput {
  name: string;
  description: string;
  /** Egyptian pounds. */
  price: number;
  stock: number;
  category: ShopCategory;
  images: string[];
  /** Anime or manga the item belongs to, for "Shop this anime". */
  animeId?: string;
  mangaId?: string;
  active: boolean;
}

export interface ShopItem extends ItemInput {
  id: string;
  shopId: string;
  createdAt: number;
  updatedAt: number;
}

export interface ItemQuery {
  shopId?: string;
  category?: ShopCategory;
  animeId?: string;
  mangaId?: string;
  search?: string;
}

export type ApiErrorCode =
  | 'invalid_input'
  | 'email_taken'
  | 'bad_credentials'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'shop_exists'
  | 'shop_not_verified'
  | 'storage_full';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly field?: string;

  constructor(code: ApiErrorCode, message: string = code, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

export interface MangawyApi {
  // Accounts
  signUp(input: { name: string; email: string; password: string; role: 'user' | 'merchant' }): Promise<Session>;
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  /** The signed-in account, or null. */
  session(): Promise<Session | null>;
  updateProfile(patch: Partial<Pick<Account, 'name' | 'status' | 'badge' | 'photo'>>): Promise<Account>;

  // Watch / read progress of the signed-in account
  loadProgress(): Promise<ProgressData>;
  saveProgress(data: ProgressData): Promise<void>;

  // Shops (merchant)
  myShop(): Promise<Shop | null>;
  /** Opens a shop, or resubmits a rejected one. It waits for an admin. */
  submitShop(input: ShopInput): Promise<Shop>;
  /** Edits a verified shop's public details (name and registration need a new review). */
  updateShop(input: ShopInput): Promise<Shop>;

  // Items (merchant of a verified shop)
  myItems(): Promise<ShopItem[]>;
  createItem(input: ItemInput): Promise<ShopItem>;
  updateItem(id: string, input: ItemInput): Promise<ShopItem>;
  deleteItem(id: string): Promise<void>;

  // Public storefront (users, web and mobile)
  shops(): Promise<Shop[]>;
  shop(id: string): Promise<Shop>;
  items(query?: ItemQuery): Promise<ShopItem[]>;
  item(id: string): Promise<{ item: ShopItem; shop: Shop }>;

  // Admin
  reviewQueue(status?: ShopStatus): Promise<Shop[]>;
  approveShop(id: string): Promise<Shop>;
  rejectShop(id: string, reason: string): Promise<Shop>;
}
