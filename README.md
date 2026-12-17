# Mangawy Website

The Mangawy website: a game-style landing page with a scroll-driven film, sign-up as
a **fan (Otaku)** or a **shop owner (Merchant)**, the mobile app's features for fans,
a merchant console, and shop verification for admins.

React 19 · TypeScript · Vite · Tailwind · GSAP ScrollTrigger · Lenis. Arabic (RTL)
and English.

```bash
npm install
npm run dev        # http://localhost:5181
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ on http://localhost:4173
npm test           # data and API tests
```

## The landing film

Like the Dashly hero, the video is turned into one WebP per frame and drawn on a
`<canvas>` as you scroll (`src/hooks/useFrameSequence.ts`); scrubbing a `<video>`
directly stutters, especially backwards. To change the film:

```bash
npm run frames                         # default: Assets/Website video
npm run frames -- "path/to/video.mp4"  # any other video
```

This writes `public/scenes/frame-*.webp`, `public/media/hero.mp4` (shown to people
who turn off animations) and `src/data/film.json`. For the default video, the script
cuts the shots that show Loopvember's own calendar, logo and web address
(`CUT` in `scripts/extract-frames.mjs`).

> The default video is Loopvember's official promo. Make sure Mangawy has the right
> to use it before the site goes public, or swap in your own footage.

## Accounts and shops

| Who | Gets |
| --- | --- |
| Otaku (`user`) | `/app`: home, manga + reader, anime + player, discover, history, arena (levels, weekly quests, seasonal event, leaderboard, trivia), chats, shops, profile |
| Merchant | everything above, plus `/merchant`: open a shop → wait for review → upload items |
| Admin | `/admin`: approve or reject shops |

A merchant's shop starts as **pending**. Once an admin approves it, the merchant can
add items (photos, price, stock, category, linked anime/manga). Active items of
verified shops show under **Shops**, on the shop's page, and on the linked anime or
manga page.

### No backend yet

`src/api/mock.ts` stands in for the backend and keeps data in this browser's
localStorage, so **items do not reach the mobile app yet**. `docs/API.md` lists the
endpoints the backend needs; then swap `MockApi` for an HTTP client in
`src/api/index.ts`.

Test accounts for the mock live in `src/api/seed.ts` (reader, verified shop, shop in
review, admin). The login page shows one-click buttons for them while
`SHOW_DEMO_ACCOUNTS` in `src/pages/Auth.tsx` is on. Turn it off when the real backend
is in place.
