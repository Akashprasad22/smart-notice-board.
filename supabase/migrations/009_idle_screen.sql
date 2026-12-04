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
