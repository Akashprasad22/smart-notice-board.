-- Admin-managed TV photo gallery (up to 20 images).

create table if not exists public.school_gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  media_path text not null unique,
  media_url text not null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.school_gallery enable row level security;

drop policy if exists "school gallery: everyone reads" on public.school_gallery;
create policy "school gallery: everyone reads" on public.school_gallery
  for select to anon, authenticated using (true);

drop policy if exists "school gallery: admin manages" on public.school_gallery;
create policy "school gallery: admin manages" on public.school_gallery
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.school_gallery to anon, authenticated;
grant insert, update, delete on public.school_gallery to authenticated;

create or replace function public.enforce_school_gallery_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('school_gallery_limit'));
  if (select count(*) from public.school_gallery) >= 20 then
    raise exception 'The school photo gallery can contain at most 20 images.';
  end if;
  return new;
end;
$$;

drop trigger if exists school_gallery_limit on public.school_gallery;
create trigger school_gallery_limit
  before insert on public.school_gallery
  for each row execute function public.enforce_school_gallery_limit();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'school_gallery'
  ) then
    alter publication supabase_realtime add table public.school_gallery;
  end if;
end;
$$;
