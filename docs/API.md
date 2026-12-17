# Mangawy API — what the website (and the mobile app) need from the backend

Today the website runs on `MockApi` (`src/api/mock.ts`), which keeps everything in
the browser's localStorage. **Shops and items saved there are not visible to the
mobile app or to other browsers.** To make a merchant's items appear in the app's
Shops, the backend must provide the endpoints below; then replace `MockApi` with an
HTTP client implementing `MangawyApi` (`src/api/types.ts`) and point the mobile app at
the same endpoints.

All bodies are JSON. Field names and shapes match `src/api/types.ts`. Times are
milliseconds since 1970 (UTC). Prices are Egyptian pounds.

## Auth

| Method | Path | Who | Body / result |
| --- | --- | --- | --- |
| POST | `/auth/signup` | anyone | `{ name, email, password, role: "user" \| "merchant" }` → `Session` |
| POST | `/auth/login` | anyone | `{ email, password }` → `Session` |
| POST | `/auth/logout` | signed in | — |
| GET | `/me` | signed in | `Account` |
| PATCH | `/me` | signed in | `{ name?, status?, badge?, photo? }` → `Account` |

`Session = { token, account }`. Send the token as `Authorization: Bearer <token>`.
Admin accounts are never created through sign-up.

Errors: `{ code, message, field? }` with HTTP 400 `invalid_input`, 409 `email_taken` /
`shop_exists`, 401 `bad_credentials` / `unauthorized`, 403 `forbidden` /
`shop_not_verified`, 404 `not_found`.

## Progress (watch & read history, XP)

| Method | Path | Who | Body / result |
| --- | --- | --- | --- |
| GET | `/me/progress` | signed in | `ProgressData` (`src/data/progress.ts`) |
| PUT | `/me/progress` | signed in | `ProgressData` |

The mobile app keeps the same data in `ProgressStore`; syncing both through this
endpoint gives one history across web and app.

## Shops — merchant

| Method | Path | Who | Body / result |
| --- | --- | --- | --- |
| GET | `/merchant/shop` | merchant | `Shop` or 404 |
| POST | `/merchant/shop` | merchant | `ShopInput` → `Shop` with `status: "pending"`. Allowed when the merchant has no shop, or theirs is `rejected` (resubmission). |
| PUT | `/merchant/shop` | merchant, verified shop | `ShopInput` → `Shop`. Changing `name` or `registration` sets `status` back to `pending`. |
| GET | `/merchant/items` | merchant | `ShopItem[]` (including hidden ones) |
| POST | `/merchant/items` | merchant, verified shop | `ItemInput` → `ShopItem` |
| PUT | `/merchant/items/:id` | owner of the item | `ItemInput` → `ShopItem` |
| DELETE | `/merchant/items/:id` | owner of the item | — |

Validation (same as the mock): shop name ≥ 2 chars, description ≥ 20, ≥ 1 category,
city, phone `^\+?[0-9 ()-]{8,18}$`, registration ≥ 4 chars. Item name ≥ 2 chars,
price > 0, stock ≥ 0 (integer), 1–4 images. Images should be uploaded as files
(e.g. `POST /uploads` → URL) rather than the data URLs the mock stores.

## Storefront — users on web and mobile

Only `verified` shops and `active` items of verified shops are returned.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/shops` | `Shop[]` |
| GET | `/shops/:id` | `Shop` |
| GET | `/items?shopId=&category=&animeId=&mangaId=&search=` | `ShopItem[]`, newest first |
| GET | `/items/:id` | `{ item, shop }` |

`animeId` / `mangaId` power "Shop this anime" on title pages. The public `Shop`
response should leave out `registration`.

## Admin — shop verification

| Method | Path | Who | Body / result |
| --- | --- | --- | --- |
| GET | `/admin/shops?status=` | admin | `Shop[]`, pending first |
| POST | `/admin/shops/:id/approve` | admin | → `Shop` (`verified`, `reviewedAt` set) |
| POST | `/admin/shops/:id/reject` | admin | `{ reason }` (≥ 5 chars) → `Shop` (`rejected`, `rejectionReason`) |

Notify the merchant (email or push) on approve and reject; the website's merchant
page already refreshes when the shop's status changes.
