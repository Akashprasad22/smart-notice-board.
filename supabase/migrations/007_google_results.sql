-- =====================================================================
-- Phase 4: Google Sheet se Result → TV + QR
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- ---------- 1. Teacher ka Google connection ----------
-- Refresh token ENCRYPTED hai (key sirf server ke paas: GOOGLE_TOKEN_KEY)
create table if not exists public.google_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  google_email text,
  refresh_token_enc text not null,
  scope text,
  connected_at timestamptz not null default now()
);

alter table public.google_connections enable row level security;

-- Har teacher sirf APNA connection dekh/badal sakta hai — doosre ka kabhi nahi
drop policy if exists "google: own row read" on public.google_connections;
create policy "google: own row read" on public.google_connections
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "google: staff inserts own" on public.google_connections;
create policy "google: staff inserts own" on public.google_connections
  for insert to authenticated with check (user_id = (select auth.uid()) and public.is_staff());

drop policy if exists "google: own row update" on public.google_connections;
create policy "google: own row update" on public.google_connections
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_staff());

drop policy if exists "google: own row delete" on public.google_connections;
create policy "google: own row delete" on public.google_connections
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.google_connections to authenticated;

-- ---------- 2. Notice mein result ka snapshot ----------
alter table public.notices add column if not exists result_data jsonb;          -- {title, tab, headers, rows}
alter table public.notices add column if not exists result_sheet_id text;
alter table public.notices add column if not exists result_tab text;
alter table public.notices add column if not exists result_fetched_at timestamptz;
