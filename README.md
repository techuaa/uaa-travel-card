# UAA Travel Card
Nuxt 3 staff portal and public card viewer backed by a Git-tracked JSON file (`data/cards.json`) — no database required.

1. `npm install`; copy `.env.example` to `.env` and set `NUXT_ADMIN_PASSWORD` (plus optional `CONFIG_BASE_URL`, `NUXT_PUBLIC_EMAIL`, `NUXT_PUBLIC_BOOKING_PHONE`).
2. `npm run dev`; open `http://localhost:3000`. `/card/demo` previews the public card.
3. Sign in locally at `/` with `NUXT_ADMIN_PASSWORD` to generate QR cards, import CSV details, print/download cards, and activate/disable/delete cards. Changes are saved automatically to `data/cards.json`.
4. To publish updates to Vercel: commit `data/cards.json` and push to GitHub so Vercel redeploys with the bundled `data/cards.json`. Add your environment variables in Vercel Project Settings (`NUXT_ADMIN_PASSWORD`, `CONFIG_BASE_URL`, `NUXT_PUBLIC_EMAIL`, `NUXT_PUBLIC_BOOKING_PHONE`).

Note: Vercel deployments are read-only at runtime (`data/cards.json` is bundled at build time). Manage/import/edit cards locally using `npm run dev`, then commit and push `data/cards.json` to update the live Vercel site.
