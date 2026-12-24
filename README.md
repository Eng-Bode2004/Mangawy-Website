# Mangawy Website

The Mangawy website: a game-style landing page with a scroll-driven film, sign-up as
a **fan (Otaku)** or a **shop owner (Merchant)**, the mobile app's features for fans,
and a merchant console for selling products.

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
| Otaku (`user`) | `/app`: home, manga + reader, anime + player, discover, history, arena (levels, quests, seasonal event, leaderboards, trivia, duels), community groups, shops, profile |
| Merchant | everything above, plus `/merchant`: open a shop → wait for review → add products → handle orders and see sales |

Shops, products and orders are on the Mangawy backend (`docs/API.md`). A new shop
starts as **pending** until an admin approves it in the Admin Dashboard (**Shops**).
Then the owner can add products (photos, price, stock, category, linked
anime/manga), which show under **Shops**, on the shop's page and on the linked
manga's page. Customers order on the website and pay the shop in cash on delivery;
an order counts as a sale once the shop marks it as delivered.

**Community** (`/app/community`) is group chat on the backend: public groups anyone
can find in Discover, and private ones joined only with an invite link
(`/app/community/join/<code>`). New messages arrive over one live connection
(`GET /community/events`); if a network blocks it, the page asks every 8 seconds.
Code: `src/lib/community.ts`, `src/api/community.ts`, `src/components/chat/`.

**Welcome tour** (`components/tour`): Mawy and an original crew of anime characters present each
feature. It is the first thing an account sees after signing in, whichever page it lands on: fans
under `/app`, shop owners under `/merchant`. The page they were opening follows when it ends.
`Crew.tsx` has the drawings, `i18n/tour.ts` what they say, `lib/tour.ts` who has seen it (remembered
by the server through `PATCH /me/preferences`, with a copy in the browser). It can be played again
from the profile page and the shop owner's header.

**Arena** (`/app/arena`) shows what the server counted: level, XP, streak, quests, season
event, badges, player and group rankings, trivia (daily challenge, own rounds, survival) and
duels (`/app/arena/duel/<id>` is the link to share).
The website never works out XP itself.
Code: `src/lib/arena.ts`, `src/api/arena.ts`, `src/components/arena/`.

**The Android app** is offered on the landing page (a badge at the top and the download section)
and on Home. Both show the newest version published in the Admin Dashboard (**App updates**), so a
new APK is on the website as soon as it is published; with none, they say it is coming soon.
Code: `src/api/app.ts`, `src/hooks/useAppRelease.ts`, `src/components/app/AppBanner.tsx`.

Any account can open a shop from its profile. The browser keeps only the profile
look and the reading progress (`src/api/local.ts`).
