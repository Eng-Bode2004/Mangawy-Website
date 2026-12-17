// Sample data for the in-browser mock backend. Test-only accounts: they
// exist only in this browser's storage and never on a real server.
//
//   Admin (reviews shops)        admin@mangawy.test   / MangawyAdmin#2026
//   Shop owner, verified shop    shop@mangawy.test    / MangawyShop#2026
//   Shop owner, awaiting review  pending@mangawy.test / MangawyShop#2026
//   Reader                       reader@mangawy.test  / MangawyReader#2026

import { ART } from '@/data/catalog';
import { hashPassword, type Database } from './mock';
import type { Account, Role, Shop, ShopItem } from './types';

export const SEED_ACCOUNTS = {
  admin: { email: 'admin@mangawy.test', password: 'MangawyAdmin#2026' },
  shop: { email: 'shop@mangawy.test', password: 'MangawyShop#2026' },
  pending: { email: 'pending@mangawy.test', password: 'MangawyShop#2026' },
  reader: { email: 'reader@mangawy.test', password: 'MangawyReader#2026' },
} as const;

async function addAccount(db: Database, id: string, role: Role, name: string, email: string, password: string, now: number, badge: string) {
  const account: Account = { id, role, name, email, createdAt: now, badge };
  const salt = `seed-${id}`;
  db.accounts[id] = { account, salt, passwordHash: await hashPassword(password, salt) };
  return account;
}

export async function seedDatabase(db: Database, now: number) {
  const day = 24 * 3600 * 1000;
  await addAccount(db, 'acc-admin', 'admin', 'Mangawy Admin', SEED_ACCOUNTS.admin.email, SEED_ACCOUNTS.admin.password, now, '🛡️');
  const owner = await addAccount(db, 'acc-shop', 'merchant', 'Youssef Adel', SEED_ACCOUNTS.shop.email, SEED_ACCOUNTS.shop.password, now, '🏪');
  const pendingOwner = await addAccount(db, 'acc-pending', 'merchant', 'Nour Hassan', SEED_ACCOUNTS.pending.email, SEED_ACCOUNTS.pending.password, now, '🏪');
  await addAccount(db, 'acc-reader', 'user', 'Denji Sam', SEED_ACCOUNTS.reader.email, SEED_ACCOUNTS.reader.password, now, '👒');

  const corner: Shop = {
    id: 'shop-otaku-corner',
    ownerId: owner.id,
    ownerName: owner.name,
    name: 'Otaku Corner',
    tagline: 'Figures, cloaks and collectibles from your favourite shows',
    description: 'A small anime store in Heliopolis with hand-picked figures, cosplay pieces and manga extras. We ship across Egypt.',
    categories: ['figures', 'cosplay', 'collectibles'],
    city: 'Cairo',
    address: '12 El-Merghany St, Heliopolis',
    phone: '+20 100 555 0101',
    registration: 'CR-48213',
    instagram: 'otakucorner.eg',
    logo: ART.chest,
    banner: ART.profileBanner,
    status: 'verified',
    submittedAt: now - 20 * day,
    reviewedAt: now - 19 * day,
    createdAt: now - 20 * day,
    updatedAt: now - 19 * day,
  };
  const scrolls: Shop = {
    id: 'shop-ink-scrolls',
    ownerId: pendingOwner.id,
    ownerName: pendingOwner.name,
    name: 'Ink & Scrolls',
    tagline: 'Arabic and English manga volumes',
    description: 'Second-hand and new manga volumes, translated editions and art books, delivered in Alexandria.',
    categories: ['manga', 'posters'],
    city: 'Alexandria',
    address: '5 Fouad St, Downtown',
    phone: '+20 122 555 0144',
    registration: 'CR-77120',
    logo: ART.book,
    status: 'pending',
    submittedAt: now - 2 * day,
    createdAt: now - 2 * day,
    updatedAt: now - 2 * day,
  };
  db.shops[corner.id] = corner;
  db.shops[scrolls.id] = scrolls;

  const item = (id: string, name: string, description: string, price: number, stock: number, category: ShopItem['category'], image: string, link: { animeId?: string; mangaId?: string }, age: number): ShopItem => ({
    id,
    shopId: corner.id,
    name,
    description,
    price,
    stock,
    category,
    images: [image],
    ...link,
    active: true,
    createdAt: now - age * day,
    updatedAt: now - age * day,
  });
  for (const i of [
    item('item-survey-cloak', 'Survey Corps cloak', 'Green hooded cloak with the Wings of Freedom on the back. One size.', 1450, 6, 'cosplay', ART.eren, { animeId: 'aot-tv', mangaId: 'aot' }, 6),
    item('item-akatsuki', 'Akatsuki cloud set', 'Red-cloud badge, ring and headband set for Naruto fans.', 620, 14, 'accessories', ART.akatsuki, { animeId: 'naruto-tv', mangaId: 'naruto' }, 5),
    item('item-treasure-chest', 'Grand Line treasure chest', 'Wooden treasure chest replica that opens, 20 cm wide.', 980, 4, 'collectibles', ART.chest, { animeId: 'op-tv', mangaId: 'op' }, 4),
    item('item-log-pose', 'Navigator compass', 'Brass compass in a leather case, a nod to the pirates of the sea.', 540, 9, 'collectibles', ART.compass, { animeId: 'op-tv' }, 3),
    item('item-manga-stand', 'Open-manga desk stand', 'Desk stand that holds your volume open while you read.', 350, 20, 'manga', ART.mangaOpen, {}, 2),
  ]) {
    db.items[i.id] = i;
  }
}
