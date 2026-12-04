-- =====================================================================
-- Step 4: 📌 Pin to top — pinned notice TV pe sabse pehle
-- SQL Editor → New query → paste → Run
-- =====================================================================

alter table public.notices add column if not exists pinned boolean not null default false;

create index if not exists notices_pinned_idx on public.notices (pinned desc, created_at desc);
