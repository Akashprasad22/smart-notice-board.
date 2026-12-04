-- =====================================================================
-- BAAKI MIGRATIONS EK SAATH: 002, 003, 006, 007, 009
-- Supabase SQL Editor -> New query -> poora paste karo -> Run
-- Dobara chalane pe bhi safe hai (sab 'if not exists' / 'drop ... if exists')
-- =====================================================================


-- ####################  002_teacher_signup.sql  ####################

-- =====================================================================
-- Step 2b: Teacher self sign-up + admin approval
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- Profile mein email bhi rakho, taaki admin ko "Teachers" list mein dikhe
alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

-- Jin users ki profile nahi bani (trigger se pehle bane), unki bhi bana do
insert into public.profiles (id, full_name, email)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', u.email), u.email
from auth.users u
on conflict (id) do nothing;

-- Naya sign-up → profile (role = pending) apne aap, naam + email ke saath
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), new.email),
    new.email
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;


-- ####################  003_festival_category.sql  ####################

-- =====================================================================
-- Step 3a: naya "festival" category (Diwali, Holi, Eid, Christmas...)
-- SQL Editor → New query → paste → Run
-- =====================================================================

alter table public.notices drop constraint if exists notices_category_check;

alter table public.notices
  add constraint notices_category_check
  check (category in ('event', 'festival', 'exam', 'holiday', 'result', 'sports', 'urgent', 'general'));


-- ####################  006_pin_notices.sql  ####################

-- =====================================================================
-- Step 4: 📌 Pin to top — pinned notice TV pe sabse pehle
-- SQL Editor → New query → paste → Run
-- =====================================================================

alter table public.notices add column if not exists pinned boolean not null default false;

create index if not exists notices_pinned_idx on public.notices (pinned desc, created_at desc);


-- ####################  007_google_results.sql  ####################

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


-- ####################  009_idle_screen.sql  ####################

-- =====================================================================
-- Idle Screen: jab koi notice na ho → Thought of the Day, Quick Fact,
-- Weather, Student News (Admin Panel → 🌤️ Idle Screen se control)
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- ---------- Settings (school_settings ki hi row mein) ----------
alter table public.school_settings add column if not exists idle_thought boolean not null default true;
alter table public.school_settings add column if not exists idle_fact boolean not null default true;
alter table public.school_settings add column if not exists idle_weather boolean not null default true;
alter table public.school_settings add column if not exists idle_news boolean not null default true;
alter table public.school_settings add column if not exists idle_between_notices boolean not null default false;
alter table public.school_settings add column if not exists builtin_content boolean not null default true;

alter table public.school_settings add column if not exists weather_place text;
alter table public.school_settings add column if not exists weather_lat double precision;
alter table public.school_settings add column if not exists weather_lon double precision;

alter table public.school_settings add column if not exists news_sources text[] not null
  default array['hindu', 'toi', 'express'];
alter table public.school_settings add column if not exists news_blocklist text;

-- ---------- Apne thoughts / facts (admin likhe) ----------
create table if not exists public.daily_content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('thought', 'fact')),
  text text not null check (char_length(text) between 3 and 400),
  author text check (char_length(author) <= 80),
  show_on date,                -- kisi khaas din ke liye (khaali = rotation mein)
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.daily_content enable row level security;
drop policy if exists "daily: everyone reads" on public.daily_content;
create policy "daily: everyone reads" on public.daily_content for select to anon, authenticated using (active or public.is_admin());
drop policy if exists "daily: admin writes" on public.daily_content;
create policy "daily: admin writes" on public.daily_content for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.daily_content to anon, authenticated;
grant insert, update, delete on public.daily_content to authenticated;

-- Activity log (migration 008 ka audit_simple: 'title'/'name' na ho to text use ho)
create or replace function public.audit_daily_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.log_activity('deleted', 'daily ' || old.kind, old.id::text, left(old.text, 120));
    return old;
  end if;
  perform public.log_activity(case when tg_op = 'INSERT' then 'created' else 'edited' end,
    'daily ' || new.kind, new.id::text, left(new.text, 120));
  return new;
end;
$$;
drop trigger if exists daily_content_audit on public.daily_content;
create trigger daily_content_audit after insert or update or delete on public.daily_content
  for each row execute function public.audit_daily_content();

-- TV pe turant
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daily_content'
  ) then
    alter publication supabase_realtime add table public.daily_content;
  end if;
end;
$$;

