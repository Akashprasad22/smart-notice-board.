-- =====================================================================
-- Step 17: World News ticker — admin khud news likhe (bahar ki news API band)
-- SQL Editor → New query → ye poora paste karo → Run
-- Har school ki apni World News (migration 015 jaisa school_id)
-- =====================================================================

create table if not exists public.world_news (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null default public.my_school_id()
    references public.school_settings (school_id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  source text not null default '' check (char_length(source) <= 60),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists world_news_school_idx on public.world_news (school_id, created_at desc);

alter table public.world_news enable row level security;

-- TV (bina login): sirf live + expire na hui news
drop policy if exists "world news: public reads active" on public.world_news;
create policy "world news: public reads active" on public.world_news for select to anon
  using (is_active and (expires_at is null or expires_at > now()));

-- Login wala: sirf apne school ki
drop policy if exists "world news: own school reads" on public.world_news;
create policy "world news: own school reads" on public.world_news for select to authenticated
  using (school_id = (select public.my_school_id()));

-- Admin: apne school ki news add / edit / delete
drop policy if exists "world news: admin manages" on public.world_news;
create policy "world news: admin manages" on public.world_news for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

grant select on public.world_news to anon, authenticated;
grant insert, update, delete on public.world_news to authenticated;

-- TV pe turant dikhe (realtime)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_news'
  ) then
    alter publication supabase_realtime add table public.world_news;
  end if;
end;
$$;

-- Check: "world_news" table bani
select count(*) as world_news_rows from public.world_news;
