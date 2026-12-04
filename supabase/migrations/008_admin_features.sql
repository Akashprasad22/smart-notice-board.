-- =====================================================================
-- Admin Panel: Emergency Alert, Activity Log, Approval, Teacher
-- management, Screens, TV settings, Storage, Calendar
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 5. Teacher management: department + "blocked" role
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists department text;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('pending', 'teacher', 'admin', 'blocked'));

-- ---------------------------------------------------------------------
-- 4 + 8. School settings: approval + TV display settings
-- ---------------------------------------------------------------------
alter table public.school_settings add column if not exists require_approval boolean not null default false;
alter table public.school_settings add column if not exists slide_seconds int not null default 10;
alter table public.school_settings add column if not exists ticker_speed text not null default 'normal';
alter table public.school_settings add column if not exists sleep_start time;
alter table public.school_settings add column if not exists sleep_end time;

alter table public.school_settings drop constraint if exists school_settings_slide_seconds_check;
alter table public.school_settings
  add constraint school_settings_slide_seconds_check check (slide_seconds between 5 and 60);
alter table public.school_settings drop constraint if exists school_settings_ticker_speed_check;
alter table public.school_settings
  add constraint school_settings_ticker_speed_check check (ticker_speed in ('slow', 'normal', 'fast'));

-- ---------------------------------------------------------------------
-- 4. Notice approval: naya status "pending"
-- ---------------------------------------------------------------------
alter table public.notices drop constraint if exists notices_status_check;
alter table public.notices
  add constraint notices_status_check check (status in ('draft', 'pending', 'live', 'archived'));

-- Approval ON ho to teacher ka notice "live" ki jagah "pending" (admin approve karega).
-- Database khud lagata hai — browser se bypass nahi ho sakta.
create or replace function public.enforce_notice_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  needs_approval boolean;
begin
  if new.status <> 'live' or public.is_admin() then
    return new;
  end if;

  select coalesce(s.require_approval, false) into needs_approval
  from public.school_settings s where s.id = 1;
  if not coalesce(needs_approval, false) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
  elsif old.status is distinct from 'live' then
    new.status := 'pending';
  elsif (new.title, new.subtitle, new.body, new.category, new.event_date, new.venue, new.highlights,
         new.link_url, new.media_url, new.result_data)
        is distinct from
        (old.title, old.subtitle, old.body, old.category, old.event_date, old.venue, old.highlights,
         old.link_url, old.media_url, old.result_data) then
    -- Approved notice ka content badla → dobara approval
    new.status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists notices_enforce_approval on public.notices;
create trigger notices_enforce_approval
  before insert or update on public.notices
  for each row execute function public.enforce_notice_approval();

-- ---------------------------------------------------------------------
-- 7. Multiple TV screens
-- ---------------------------------------------------------------------
create table if not exists public.screens (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  location text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.screens enable row level security;

drop policy if exists "screens: everyone reads" on public.screens;
create policy "screens: everyone reads" on public.screens for select to anon, authenticated using (true);
drop policy if exists "screens: admin writes" on public.screens;
create policy "screens: admin writes" on public.screens for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.screens to anon, authenticated;
grant insert, update, delete on public.screens to authenticated;

-- TV har minute "main online hoon" batata hai (sirf last_seen_at badalta hai)
create or replace function public.screen_heartbeat(p_screen uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.screens set last_seen_at = now() where id = p_screen;
$$;
revoke execute on function public.screen_heartbeat(uuid) from public;
grant execute on function public.screen_heartbeat(uuid) to anon, authenticated;

-- Notice kin TVs pe dikhe (khaali = saare TVs)
alter table public.notices add column if not exists screen_ids uuid[] not null default '{}';

-- ---------------------------------------------------------------------
-- 1. Emergency alert
-- ---------------------------------------------------------------------
create table if not exists public.emergency_alerts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  message text check (char_length(message) <= 500),
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
-- Ek samay pe sirf ek alert chalu
create unique index if not exists emergency_alerts_one_active on public.emergency_alerts ((true)) where active;

alter table public.emergency_alerts enable row level security;
drop policy if exists "alerts: everyone reads active" on public.emergency_alerts;
create policy "alerts: everyone reads active" on public.emergency_alerts
  for select to anon, authenticated using (active or public.is_admin());
drop policy if exists "alerts: admin writes" on public.emergency_alerts;
create policy "alerts: admin writes" on public.emergency_alerts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.emergency_alerts to anon, authenticated;
grant insert, update on public.emergency_alerts to authenticated;

-- ---------------------------------------------------------------------
-- 11. School calendar / holidays
-- ---------------------------------------------------------------------
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  start_date date not null,
  end_date date,
  kind text not null default 'holiday' check (kind in ('holiday', 'exam', 'event', 'other')),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
alter table public.calendar_events enable row level security;
drop policy if exists "calendar: everyone reads" on public.calendar_events;
create policy "calendar: everyone reads" on public.calendar_events for select to anon, authenticated using (true);
drop policy if exists "calendar: admin writes" on public.calendar_events;
create policy "calendar: admin writes" on public.calendar_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.calendar_events to anon, authenticated;
grant insert, update, delete on public.calendar_events to authenticated;

-- ---------------------------------------------------------------------
-- 9. Storage: admin files ki list dekh sake (usage + cleanup)
-- ---------------------------------------------------------------------
drop policy if exists "notice-media: admin lists" on storage.objects;
create policy "notice-media: admin lists" on storage.objects
  for select to authenticated
  using (bucket_id = 'notice-media' and public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Activity log — database triggers likhte hain (koi badal/mita nahi sakta)
-- ---------------------------------------------------------------------
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_name text,
  action text not null,
  entity text not null,
  entity_id text,
  summary text,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_created_idx on public.activity_log (created_at desc);

alter table public.activity_log enable row level security;
drop policy if exists "activity: admin reads" on public.activity_log;
create policy "activity: admin reads" on public.activity_log for select to authenticated using (public.is_admin());
grant select on public.activity_log to authenticated;

create or replace function public.log_activity(p_action text, p_entity text, p_entity_id text, p_summary text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  insert into public.activity_log (actor_id, actor_name, action, entity, entity_id, summary)
  values (
    uid,
    coalesce((select coalesce(p.full_name, p.email) from public.profiles p where p.id = uid), 'System'),
    p_action, p_entity, p_entity_id, left(p_summary, 300)
  );
end;
$$;
revoke execute on function public.log_activity(text, text, text, text) from public, anon, authenticated;

create or replace function public.audit_notices()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity('created', 'notice', new.id::text, new.title || ' (' || new.status || ')');
  elsif tg_op = 'DELETE' then
    perform public.log_activity('deleted', 'notice', old.id::text, old.title);
    return old;
  elsif old.status is distinct from new.status then
    perform public.log_activity(
      case
        when old.status = 'pending' and new.status = 'live' then 'approved'
        when old.status = 'pending' and new.status = 'draft' then 'rejected'
        else 'status changed'
      end,
      'notice', new.id::text, new.title || ': ' || old.status || ' → ' || new.status);
  elsif (to_jsonb(old) ->> 'pinned') is distinct from (to_jsonb(new) ->> 'pinned') then
    perform public.log_activity(
      case when (to_jsonb(new) ->> 'pinned') = 'true' then 'pinned' else 'unpinned' end,
      'notice', new.id::text, new.title);
  else
    perform public.log_activity('edited', 'notice', new.id::text, new.title);
  end if;
  return new;
end;
$$;
drop trigger if exists notices_audit on public.notices;
create trigger notices_audit after insert or update or delete on public.notices
  for each row execute function public.audit_notices();

create or replace function public.audit_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role is distinct from new.role then
    perform public.log_activity('role changed', 'teacher', new.id::text,
      coalesce(new.full_name, new.email) || ': ' || old.role || ' → ' || new.role);
  elsif (old.full_name, old.department) is distinct from (new.full_name, new.department) then
    perform public.log_activity('edited', 'teacher', new.id::text, coalesce(new.full_name, new.email));
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_audit on public.profiles;
create trigger profiles_audit after update on public.profiles
  for each row execute function public.audit_profiles();

create or replace function public.audit_simple()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  label text;
begin
  if tg_table_name = 'school_settings' then
    perform public.log_activity('updated', 'settings', '1', 'School settings');
    return new;
  end if;

  if tg_table_name = 'emergency_alerts' then
    if tg_op = 'INSERT' then
      perform public.log_activity('alert started', 'alert', new.id::text, new.title);
    elsif old.active and not new.active then
      perform public.log_activity('alert ended', 'alert', new.id::text, new.title);
    end if;
    return new;
  end if;

  -- screens (name) / calendar_events (title) — jsonb se padho taaki dono table chalein
  if tg_op = 'DELETE' then
    label := coalesce(to_jsonb(old) ->> 'name', to_jsonb(old) ->> 'title');
    perform public.log_activity('deleted', tg_table_name, old.id::text, label);
    return old;
  end if;
  label := coalesce(to_jsonb(new) ->> 'name', to_jsonb(new) ->> 'title');
  perform public.log_activity(case when tg_op = 'INSERT' then 'created' else 'edited' end,
    tg_table_name, new.id::text, label);
  return new;
end;
$$;

drop trigger if exists school_settings_audit on public.school_settings;
create trigger school_settings_audit after update on public.school_settings
  for each row execute function public.audit_simple();
drop trigger if exists alerts_audit on public.emergency_alerts;
create trigger alerts_audit after insert or update on public.emergency_alerts
  for each row execute function public.audit_simple();
drop trigger if exists calendar_audit on public.calendar_events;
create trigger calendar_audit after insert or update or delete on public.calendar_events
  for each row execute function public.audit_simple();
-- Screens: heartbeat (last_seen_at) har minute badalta hai — usko log mat karo
drop trigger if exists screens_audit on public.screens;
create trigger screens_audit after insert or delete or update of name, location on public.screens
  for each row execute function public.audit_simple();

-- ---------------------------------------------------------------------
-- Realtime: TV pe alert / calendar turant
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['emergency_alerts', 'calendar_events'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
