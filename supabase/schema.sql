-- Run this in your Supabase project's SQL Editor before starting the app.
create table if not exists public.cards (
  id uuid primary key,
  name text not null default '',
  phone text not null default '',
  status text not null default 'unassigned' check (status in ('unassigned', 'active', 'disabled')),
  created timestamptz not null default now()
);

create index if not exists cards_created_idx on public.cards (created asc);

-- Allows the server-side anon/publishable key to read and write cards immediately.
-- For stricter production security, enable RLS and set NUXT_SUPABASE_KEY to your service_role key.
alter table public.cards disable row level security;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.cards to anon, authenticated;
