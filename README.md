# UAA Travel Card
Nuxt 3 staff portal and public card viewer backed by a local JSON file (`data/cards.json`) — no database required.

1. `npm install`; copy `.env.example` to `.env` and set `NUXT_ADMIN_PASSWORD`.
2. `npm run dev`; open `http://localhost:3000`. `/card/demo` previews the public card.
3. Sign in at `/` with `NUXT_ADMIN_PASSWORD`, generate cards, download QR PNGs, and activate/disable cards. Cards are saved automatically to `data/cards.json`.
4. For production, run `npm run build` and `node .output/server/index.mjs` on a host with a persistent disk (local/VPS/Docker). Serverless hosts with read-only or ephemeral filesystems (like Vercel) will not persist runtime edits to `data/cards.json`.

Prototype limitations: shared staff password held in browser memory until refresh/sign-out, no staff accounts, audit log, rate limiting, or automated backup workflow. Back up `data/cards.json` regularly, use a long random password, and serve over HTTPS. Public active card data is visible to anyone with its URL; obtain consent.
