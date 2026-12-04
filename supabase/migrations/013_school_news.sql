-- Admin-managed school news shown in the TV's School News panel.
create table if not exists public.school_news (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 220),
  summary text not null default '' check (char_length(summary) <= 600),
  category text not null default 'School Update'
    check (category in ('School Update', 'Sports', 'Achievement', 'Exam', 'Event', 'Notice')),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.school_news enable row level security;

drop policy if exists "school news: public reads active" on public.school_news;
create policy "school news: public reads active" on public.school_news
  for select to anon, authenticated
  using (is_active and (expires_at is null or expires_at > now()));

drop policy if exists "school news: admin manages" on public.school_news;
create policy "school news: admin manages" on public.school_news
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.school_news to anon, authenticated;
grant insert, update, delete on public.school_news to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'school_news'
  ) then
    alter publication supabase_realtime add table public.school_news;
  end if;
end;
$$;
