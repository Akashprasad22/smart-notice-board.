-- =====================================================================
-- Smart Notice Board — Step 2 database setup
-- Supabase Dashboard → SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- ---------- 1. PROFILES: kaun teacher hai, kaun admin ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  -- 'pending' = login to hai par notice nahi daal sakta (admin approve karega)
  role text not null default 'pending' check (role in ('pending', 'teacher', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Naya user banne pe apne aap profile ban jaye (role = pending)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: kya current user teacher/admin hai?
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('teacher', 'admin')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Har user sirf apna profile dekh sakta hai; admin sabka
drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

-- Sirf admin role badal sakta hai
drop policy if exists "profiles: admin updates" on public.profiles;
create policy "profiles: admin updates" on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- 2. NOTICES ----------
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  subtitle text,
  body text,
  category text not null default 'general'
    check (category in ('event', 'exam', 'holiday', 'result', 'sports', 'urgent', 'general')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  event_date date,
  venue text,
  highlights text[] not null default '{}',
  image_url text,
  link_url text,
  start_at timestamptz not null default now(),
  end_at timestamptz,
  status text not null default 'live' check (status in ('draft', 'live', 'archived')),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notices_live_idx on public.notices (status, start_at, end_at);
create index if not exists notices_created_by_idx on public.notices (created_by);

alter table public.notices enable row level security;

-- TV display (bina login) sirf LIVE aur abhi-valid notices dekh sakta hai
drop policy if exists "notices: public reads live" on public.notices;
create policy "notices: public reads live" on public.notices
  for select to anon, authenticated
  using (
    status = 'live'
    and start_at <= now()
    and (end_at is null or end_at > now())
  );

-- Teacher/admin saare notices dekh sakte hain (draft, expired bhi)
drop policy if exists "notices: staff reads all" on public.notices;
create policy "notices: staff reads all" on public.notices
  for select to authenticated
  using (public.is_staff());

-- Teacher/admin naya notice daal sakte hain (apne naam se)
drop policy if exists "notices: staff inserts" on public.notices;
create policy "notices: staff inserts" on public.notices
  for insert to authenticated
  with check (public.is_staff() and created_by = (select auth.uid()));

-- Teacher apna notice, admin kisi ka bhi edit/delete kar sakta hai
drop policy if exists "notices: owner or admin updates" on public.notices;
create policy "notices: owner or admin updates" on public.notices
  for update to authenticated
  using (public.is_admin() or (public.is_staff() and created_by = (select auth.uid())))
  with check (public.is_admin() or (public.is_staff() and created_by = (select auth.uid())));

drop policy if exists "notices: owner or admin deletes" on public.notices;
create policy "notices: owner or admin deletes" on public.notices
  for delete to authenticated
  using (public.is_admin() or (public.is_staff() and created_by = (select auth.uid())));

-- updated_at apne aap update ho
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists notices_touch_updated_at on public.notices;
create trigger notices_touch_updated_at
  before update on public.notices
  for each row execute function public.touch_updated_at();

-- ---------- 3. API access ----------
grant select on public.notices to anon;
grant select, insert, update, delete on public.notices to authenticated;
grant select, update on public.profiles to authenticated;

-- ---------- 4. REALTIME: TV pe turant update ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notices'
  ) then
    alter publication supabase_realtime add table public.notices;
  end if;
end;
$$;
