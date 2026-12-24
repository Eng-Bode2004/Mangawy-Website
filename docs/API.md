# Mangawy API — shops and orders

Accounts, the anime catalogue, streaming, shops, products and orders live on the
Mangawy backend (`Backend`, `/api/v1`). The website talks to it through
`src/api/live.ts` (accounts, streaming), `src/api/manga.ts` (the manga library and
each reader's place) and `src/api/shops.ts` (shops and orders). Only the profile
look (photo, badge, status) is still kept in the browser (`src/api/local.ts`).

Bodies are JSON, shapes match `src/api/types.ts`, times are milliseconds since 1970
(UTC) and prices are Egyptian pounds. Errors are `{ error: { code, message, field?, details? } }`;
`details.reason` is one of `SHOP_EXISTS`, `SHOP_NOT_VERIFIED`, `OUT_OF_STOCK`, `OWN_SHOP`.

## Storefront — anyone

Only `verified` shops and `active` products of verified shops are returned. The public
`Shop` leaves out `registration` and the review details.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/shops` | `Shop[]` |
| GET | `/shops/:id` | `Shop` |
| GET | `/items?shopId=&category=&animeId=&mangaId=&search=` | `ShopItem[]`, newest first |
| GET | `/items/:id` | `{ item, shop }` |
| GET | `/media/public/shop/:id` | a shop or product picture |

## Orders — signed in

The customer pays the shop in cash on delivery.

| Method | Path | Body / result |
| --- | --- | --- |
| GET | `/orders` | `{ items: Order[] }`, the caller's own |
| POST | `/orders` | `{ items: [{ itemId, quantity }], name, phone, city, address, note? }` → `Order`. One shop per order; prices come from the server and stock is taken right away. |
| POST | `/orders/:id/cancel` | Only while `new`. Stock goes back. |

## Shop owner — `/merchant`

`POST /merchant/join` turns any account into a shop owner; signing up with
`accountType: "MERCHANT"` does the same.

| Method | Path | Body / result |
| --- | --- | --- |
| POST | `/merchant/images` | the JPG, PNG or WebP file itself (3 MB at most) → `{ url }`, used in `logo`, `banner` and `images` |
| GET | `/merchant/shop` | `Shop` or 404 |
| POST | `/merchant/shop` | `ShopInput` → `Shop` (`pending`). For a first shop, or to resend a `rejected` one. |
| PUT | `/merchant/shop` | Verified shops. Changing `name` or `registration` sends it back to `pending`. |
| GET / POST | `/merchant/items` | own products, hidden ones too / `ItemInput` → `ShopItem` |
| PUT / DELETE | `/merchant/items/:id` | own product |
| GET | `/merchant/orders?status=&page=&limit=` | `{ items, total, page, limit }` |
| POST | `/merchant/orders/:id/status` | `{ status, reason? }`: `new` → `confirmed` → `shipped` → `delivered` (shipping can be skipped), or `cancelled` before delivery |
| GET | `/merchant/stats?days=30` | `SalesStats` |

## Admin — `/admin/shops`

Used by the Admin Dashboard. Needs an admin session and the `shops:review` permission.

| Method | Path | Body / result |
| --- | --- | --- |
| GET | `/admin/shops?status=&search=&page=&limit=` | shops with their owner and totals, waiting ones first |
| GET | `/admin/shops/stats?days=30` | sales of every shop together |
| GET | `/admin/shops/orders?shopId=&status=&search=&page=&limit=` | orders |
| GET | `/admin/shops/:id?days=30` | `{ shop, items, stats }` |
| POST | `/admin/shops/:id/approve` | also reopens a suspended shop |
| POST | `/admin/shops/:id/reject`, `/suspend` | `{ reason }` (5+ characters), emailed to the owner |

A sale is an order marked `delivered`, counted on that day (Egypt time).
