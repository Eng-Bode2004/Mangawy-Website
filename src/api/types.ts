// Shapes shared by the website and the Mangawy server (docs/API.md).

import type { ProgressData } from '@/data/progress';

/** Shop owners and creators can also watch, read and buy like everyone else. */
export type Role = 'user' | 'merchant' | 'creator';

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

export type ShopStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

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
  status: ShopStatus;
  /** Why an admin rejected or suspended it (only the owner gets this). */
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

export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface Delivery {
  name: string;
  phone: string;
  city: string;
  address: string;
}

/** The customer pays the shop in cash on delivery. */
export interface OrderInput extends Delivery {
  items: { itemId: string; quantity: number }[];
  note?: string;
}

export interface Order {
  id: string;
  number: string;
  shopId: string;
  shopName: string;
  customer: Delivery;
  note?: string;
  items: { itemId: string; name: string; category: ShopCategory; price: number; quantity: number }[];
  total: number;
  status: OrderStatus;
  cancelledBy?: 'customer' | 'shop';
  cancelReason?: string;
  createdAt: number;
}

/** Sales are delivered orders. */
export interface SalesStats {
  days: number;
  period: { orders: number; delivered: number; revenue: number; averageOrder: number };
  allTime: { delivered: number; revenue: number };
  open: { orders: number; value: number };
  ordersByStatus: Record<OrderStatus, number>;
  series: { date: string; orders: number; delivered: number; revenue: number }[];
  topProducts: { itemId: string; name: string; quantity: number; revenue: number }[];
}

export type ApiErrorCode = 'invalid_input' | 'bad_credentials' | 'unauthorized' | 'storage_full';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly field?: string;

  constructor(code: ApiErrorCode, message: string = code, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

export interface AccountApi {
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  /** The signed-in account, or null. */
  session(): Promise<Session | null>;
  updateProfile(patch: Partial<Pick<Account, 'name' | 'status' | 'badge' | 'photo'>>): Promise<Account>;

  // Watch / read progress of the signed-in account
  loadProgress(): Promise<ProgressData>;
  saveProgress(data: ProgressData): Promise<void>;
}
