-- =====================================================================
-- School Settings: naam, logo, details — Admin Panel se badlo
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

create table if not exists public.school_settings (
  id int primary key default 1 check (id = 1),   -- sirf ek hi row
  school_name text not null default 'Your School Name' check (char_length(school_name) between 1 and 120),
  tagline text default 'Digital Notice Board',
  logo_url text,
  logo_path text,
  address text,
  phone text,
  email text,
  website text,
  ticker_message text,                            -- TV ke neeche scrolling line mein sabse pehle
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.school_settings (id) values (1) on conflict (id) do nothing;

alter table public.school_settings enable row level security;

-- TV (bina login) aur sab log padh sakte hain
drop policy if exists "school_settings: everyone reads" on public.school_settings;
create policy "school_settings: everyone reads" on public.school_settings
  for select to anon, authenticated
  using (true);

-- Sirf admin badal sakta hai
drop policy if exists "school_settings: admin updates" on public.school_settings;
create policy "school_settings: admin updates" on public.school_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.school_settings to anon, authenticated;
grant update on public.school_settings to authenticated;

-- TV pe naam/logo turant badle
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'school_settings'
  ) then
    alter publication supabase_realtime add table public.school_settings;
  end if;
end;
$$;
