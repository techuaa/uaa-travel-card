# UAA Travel Card
Nuxt 3 staff portal and public card viewer backed by Supabase.

1. `npm install`; copy `.env.example` to `.env` and fill in `NUXT_ADMIN_PASSWORD`, `NUXT_SUPABASE_URL`, and `NUXT_SUPABASE_KEY` (plus optional `CONFIG_BASE_URL`, `NUXT_PUBLIC_EMAIL`, `NUXT_PUBLIC_BOOKING_PHONE`).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase project's **SQL Editor** to create the `public.cards` table.
3. `npm run dev` (listens on `localhost` and your LAN IP); open `http://localhost:3000`. `/card/demo` previews the public card.
4. Sign in at `/` with `NUXT_ADMIN_PASSWORD` to generate QR cards, import CSV details, print/download cards, and activate/disable/delete cards.
5. For Vercel deployment, push to GitHub, import in Vercel, and add the environment variables from `.env.example` in Vercel Project Settings.

Prototype limitations: shared staff password held in `sessionStorage`, no staff accounts, audit log, or rate limiting. For production hardening, enable RLS on `public.cards` and use your Supabase `service_role` key in `NUXT_SUPABASE_KEY`. Use a long random staff password and HTTPS.
