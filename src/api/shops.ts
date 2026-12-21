// Shops, products, orders and sales on the Mangawy server (docs/API.md).
import { live, LiveError } from './live';
import type { ItemInput, ItemQuery, Order, OrderInput, OrderStatus, SalesStats, Shop, ShopInput, ShopItem } from './types';

/** A picked photo is a data URL until it is saved; then it is uploaded and replaced by its address. */
async function uploaded(picture: string): Promise<string> {
  if (!picture.startsWith('data:')) return picture;
  const [head = '', data = ''] = picture.split(',');
  const type = /^data:([^;,]+)/.exec(head)?.[1] ?? 'image/jpeg';
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return (await live.request<{ url: string }>('POST', '/merchant/images', new Blob([bytes], { type }))).url;
}

const query = (q: object) => {
  const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));
  return p.size ? `?${p}` : '';
};

const shopBody = async ({ name, tagline, description, categories, city, address, phone, registration, instagram, logo, banner }: ShopInput) => ({
  name, tagline, description, categories, city, address, phone, registration, instagram,
  logo: logo && (await uploaded(logo)),
  banner: banner && (await uploaded(banner)),
});

const itemBody = async ({ name, description, price, stock, category, images, animeId, mangaId, active }: ItemInput) => ({
  name, description, price, stock, category, animeId, mangaId, active,
  images: await Promise.all(images.map(uploaded)),
});

class ShopApi {
  private readonly listeners = new Set<() => void>();

  /** Called after every change made here, so open pages reload. */
  subscribe(l: () => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private async change<T>(run: Promise<T>): Promise<T> {
    const v = await run;
    for (const l of this.listeners) l();
    return v;
  }

  // Storefront
  shops = () => live.request<Shop[]>('GET', '/shops');
  shop = (id: string) => live.request<Shop>('GET', `/shops/${encodeURIComponent(id)}`);
  items = (q: ItemQuery = {}) => live.request<ShopItem[]>('GET', `/items${query(q)}`);
  item = (id: string) => live.request<{ item: ShopItem; shop: Shop }>('GET', `/items/${encodeURIComponent(id)}`);

  // Customer
  orders = async () => (await live.request<{ items: Order[] }>('GET', '/orders')).items;
  order = (input: OrderInput) => this.change(live.request<Order>('POST', '/orders', input));
  cancelOrder = (id: string) => this.change(live.request<Order>('POST', `/orders/${id}/cancel`));

  // Shop owner
  /** Turns the signed-in account into a shop owner too. */
  becomeMerchant = () => live.request('POST', '/merchant/join').then(() => live.reload());
  async myShop(): Promise<Shop | null> {
    try {
      return await live.request<Shop>('GET', '/merchant/shop');
    } catch (e) {
      if (e instanceof LiveError && e.status === 404) return null;
      throw e;
    }
  }
  submitShop = async (v: ShopInput) => this.change(live.request<Shop>('POST', '/merchant/shop', await shopBody(v)));
  updateShop = async (v: ShopInput) => this.change(live.request<Shop>('PUT', '/merchant/shop', await shopBody(v)));
  myItems = () => live.request<ShopItem[]>('GET', '/merchant/items');
  createItem = async (v: ItemInput) => this.change(live.request<ShopItem>('POST', '/merchant/items', await itemBody(v)));
  updateItem = async (id: string, v: ItemInput) => this.change(live.request<ShopItem>('PUT', `/merchant/items/${id}`, await itemBody(v)));
  deleteItem = (id: string) => this.change(live.request('DELETE', `/merchant/items/${id}`));
  shopOrders = (q: { status?: OrderStatus; page?: number; limit?: number } = {}) => live.request<{ items: Order[]; total: number; page: number; limit: number }>('GET', `/merchant/orders${query(q)}`);
  moveOrder = (id: string, status: Exclude<OrderStatus, 'new'>, reason?: string) => this.change(live.request<Order>('POST', `/merchant/orders/${id}/status`, { status, reason }));
  stats = (days = 30) => live.request<SalesStats>('GET', `/merchant/stats?days=${days}`);
}

export const shopApi = new ShopApi();
