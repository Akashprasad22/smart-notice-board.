-- =====================================================================
-- 015: Har naye admin ka APNA school — alag Admin Panel data + alag TV
--   • school_settings ki ek row = ek school (pehle sirf ek row thi, id = 1)
--   • Har data table mein school_id — admin sirf apne school ka data dekhe/badle
--   • Purane users + purana saara data → pehla (default) school, jaisa tha waisa
--   • Naya user OTP verify kare → naya khaali school ban jata hai (migration 014 ka trigger)
-- SQL Editor → New query → ye poora paste karo → Run
-- (Migration 014 pehle chal chuka hona chahiye. Dobara chalane pe bhi safe hai.)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. school_settings: ab kai rows (har school ki ek)
-- ---------------------------------------------------------------------
alter table public.school_settings drop constraint if exists school_settings_id_check;

create sequence if not exists public.school_settings_id_seq owned by public.school_settings.id;
select setval('public.school_settings_id_seq', greatest((select coalesce(max(id), 1) from public.school_settings), 1));
alter table public.school_settings alter column id set default nextval('public.school_settings_id_seq');

alter table public.school_settings add column if not exists school_id uuid not null default gen_random_uuid();
create unique index if not exists school_settings_school_id_key on public.school_settings (school_id);

-- Agar table khaali ho to default school bana do
insert into public.school_settings (id) select 1 where not exists (select 1 from public.school_settings);

-- ---------------------------------------------------------------------
-- 2. profiles.school_id + helper: "mera school"
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists school_id uuid
  references public.school_settings (school_id) on delete set null;
create index if not exists profiles_school_idx on public.profiles (school_id);

-- Purane (verified / approved) users → default school (sabse pehli row)
update public.profiles p
set school_id = (select s.school_id from public.school_settings s order by s.id limit 1)
from auth.users u
where u.id = p.id
  and p.school_id is null
  and (u.email_confirmed_at is not null or p.role in ('admin', 'teacher', 'blocked'));

create or replace function public.my_school_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select school_id from public.profiles where id = (select auth.uid());
$$;
grant execute on function public.my_school_id() to anon, authenticated;

-- Ye storage file (folder = uploader ka user id) mere school ke kisi user ki hai?
create or replace function public.user_in_my_school(p_user text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id::text = p_user and p.school_id is not null and p.school_id = public.my_school_id()
  );
$$;
grant execute on function public.user_in_my_school(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Har data table mein school_id (purana data → default school)
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  def uuid := (select s.school_id from public.school_settings s order by s.id limit 1);
begin
  foreach t in array array['notices', 'screens', 'emergency_alerts', 'calendar_events',
                           'daily_content', 'school_gallery', 'school_news', 'activity_log'] loop
    execute format('alter table public.%I add column if not exists school_id uuid
                    references public.school_settings (school_id) on delete cascade', t);
    execute format('update public.%I set school_id = %L where school_id is null', t, def);
    execute format('alter table public.%I alter column school_id set default public.my_school_id()', t);
    execute format('create index if not exists %I on public.%I (school_id)', t || '_school_idx', t);
    -- activity_log mein system wale kaam (bina login) ka school khaali ho sakta hai
    if t <> 'activity_log' then
      execute format('alter table public.%I alter column school_id set not null', t);
    end if;
  end loop;
end;
$$;

-- Ek school mein ek samay pe ek hi emergency alert (pehle poore app mein ek tha)
drop index if exists public.emergency_alerts_one_active;
create unique index if not exists emergency_alerts_one_active_per_school
  on public.emergency_alerts (school_id) where active;

-- ---------------------------------------------------------------------
-- 4. RLS: TV (anon) sab school ka public data padh sakta hai — TV apne school se filter karta hai.
--    Login wala user sirf APNE school ka data dekhe/badle.
-- ---------------------------------------------------------------------

-- profiles
drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (public.is_admin() and school_id = (select public.my_school_id())));
drop policy if exists "profiles: admin updates" on public.profiles;
create policy "profiles: admin updates" on public.profiles
  for update to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- school_settings
drop policy if exists "school_settings: everyone reads" on public.school_settings;
create policy "school_settings: everyone reads" on public.school_settings
  for select to anon using (true);
drop policy if exists "school_settings: own school reads" on public.school_settings;
create policy "school_settings: own school reads" on public.school_settings
  for select to authenticated using (school_id = (select public.my_school_id()));
drop policy if exists "school_settings: admin updates" on public.school_settings;
create policy "school_settings: admin updates" on public.school_settings
  for update to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- notices
drop policy if exists "notices: public reads live" on public.notices;
create policy "notices: public reads live" on public.notices
  for select to anon
  using (status = 'live' and start_at <= now() and (end_at is null or end_at > now()));
drop policy if exists "notices: staff reads all" on public.notices;
create policy "notices: staff reads all" on public.notices
  for select to authenticated
  using (public.is_staff() and school_id = (select public.my_school_id()));
drop policy if exists "notices: staff inserts" on public.notices;
create policy "notices: staff inserts" on public.notices
  for insert to authenticated
  with check (public.is_staff() and created_by = (select auth.uid()) and school_id = (select public.my_school_id()));
drop policy if exists "notices: owner or admin updates" on public.notices;
create policy "notices: owner or admin updates" on public.notices
  for update to authenticated
  using (school_id = (select public.my_school_id())
         and (public.is_admin() or (public.is_staff() and created_by = (select auth.uid()))))
  with check (school_id = (select public.my_school_id())
              and (public.is_admin() or (public.is_staff() and created_by = (select auth.uid()))));
drop policy if exists "notices: owner or admin deletes" on public.notices;
create policy "notices: owner or admin deletes" on public.notices
  for delete to authenticated
  using (school_id = (select public.my_school_id())
         and (public.is_admin() or (public.is_staff() and created_by = (select auth.uid()))));

-- screens
drop policy if exists "screens: everyone reads" on public.screens;
create policy "screens: everyone reads" on public.screens for select to anon using (true);
drop policy if exists "screens: own school reads" on public.screens;
create policy "screens: own school reads" on public.screens for select to authenticated
  using (school_id = (select public.my_school_id()));
drop policy if exists "screens: admin writes" on public.screens;
create policy "screens: admin writes" on public.screens for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- emergency_alerts
drop policy if exists "alerts: everyone reads active" on public.emergency_alerts;
create policy "alerts: everyone reads active" on public.emergency_alerts
  for select to anon using (active);
drop policy if exists "alerts: own school reads" on public.emergency_alerts;
create policy "alerts: own school reads" on public.emergency_alerts
  for select to authenticated using (school_id = (select public.my_school_id()));
drop policy if exists "alerts: admin writes" on public.emergency_alerts;
create policy "alerts: admin writes" on public.emergency_alerts for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- calendar_events
drop policy if exists "calendar: everyone reads" on public.calendar_events;
create policy "calendar: everyone reads" on public.calendar_events for select to anon using (true);
drop policy if exists "calendar: own school reads" on public.calendar_events;
create policy "calendar: own school reads" on public.calendar_events for select to authenticated
  using (school_id = (select public.my_school_id()));
drop policy if exists "calendar: admin writes" on public.calendar_events;
create policy "calendar: admin writes" on public.calendar_events for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- activity_log
drop policy if exists "activity: admin reads" on public.activity_log;
create policy "activity: admin reads" on public.activity_log for select to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()));

-- daily_content
drop policy if exists "daily: everyone reads" on public.daily_content;
create policy "daily: everyone reads" on public.daily_content for select to anon using (active);
drop policy if exists "daily: own school reads" on public.daily_content;
create policy "daily: own school reads" on public.daily_content for select to authenticated
  using (school_id = (select public.my_school_id()));
drop policy if exists "daily: admin writes" on public.daily_content;
create policy "daily: admin writes" on public.daily_content for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- school_gallery
drop policy if exists "school gallery: everyone reads" on public.school_gallery;
create policy "school gallery: everyone reads" on public.school_gallery for select to anon using (true);
drop policy if exists "school gallery: own school reads" on public.school_gallery;
create policy "school gallery: own school reads" on public.school_gallery for select to authenticated
  using (school_id = (select public.my_school_id()));
drop policy if exists "school gallery: admin manages" on public.school_gallery;
create policy "school gallery: admin manages" on public.school_gallery for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- school_news
drop policy if exists "school news: public reads active" on public.school_news;
create policy "school news: public reads active" on public.school_news for select to anon
  using (is_active and (expires_at is null or expires_at > now()));
drop policy if exists "school news: own school reads" on public.school_news;
create policy "school news: own school reads" on public.school_news for select to authenticated
  using (school_id = (select public.my_school_id()));
drop policy if exists "school news: admin manages" on public.school_news;
create policy "school news: admin manages" on public.school_news for all to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

-- Storage: admin sirf apne school ke users ki files dekhe / mitaye
drop policy if exists "notice-media: admin lists" on storage.objects;
create policy "notice-media: admin lists" on storage.objects
  for select to authenticated
  using (bucket_id = 'notice-media' and public.is_admin()
         and public.user_in_my_school((storage.foldername(name))[1]));
drop policy if exists "notice-media: owner or admin deletes" on storage.objects;
create policy "notice-media: owner or admin deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'notice-media'
         and (owner_id = (select auth.uid())::text
              or (public.is_admin() and public.user_in_my_school((storage.foldername(name))[1]))));

-- ---------------------------------------------------------------------
-- 5. Triggers jo "id = 1" ya poori table dekhte the → ab apna school
-- ---------------------------------------------------------------------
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
  from public.school_settings s where s.school_id = new.school_id;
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
    new.status := 'pending';
  end if;
  return new;
end;
$$;

create or replace function public.enforce_school_gallery_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('school_gallery_limit:' || new.school_id::text));
  if (select count(*) from public.school_gallery g where g.school_id = new.school_id) >= 20 then
    raise exception 'The school photo gallery can contain at most 20 images.';
  end if;
  return new;
end;
$$;

-- Activity log mein bhi school likho
create or replace function public.log_activity(p_action text, p_entity text, p_entity_id text, p_summary text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  insert into public.activity_log (actor_id, actor_name, action, entity, entity_id, summary, school_id)
  values (
    uid,
    coalesce((select coalesce(p.full_name, p.email) from public.profiles p where p.id = uid), 'System'),
    p_action, p_entity, p_entity_id, left(p_summary, 300),
    public.my_school_id()
  );
end;
$$;
revoke execute on function public.log_activity(text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. OTP verify → admin + (naya user ho to) naya khaali school
-- ---------------------------------------------------------------------
create or replace function public.promote_on_email_confirm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles%rowtype;
  new_school uuid;
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    select * into p from public.profiles where id = new.id;
    if not found or p.role = 'blocked' then
      return new;
    end if;

    if p.school_id is null then
      insert into public.school_settings default values returning school_id into new_school;
      update public.profiles set school_id = new_school, role = 'admin' where id = new.id;
    elsif p.role = 'pending' then
      update public.profiles set role = 'admin' where id = new.id;
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.promote_on_email_confirm() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_confirmed on auth.users;
create trigger on_auth_user_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.promote_on_email_confirm();

-- Verified admin jinka school abhi tak nahi (kisi wajah se) → unka bhi naya school
do $$
declare
  r record;
  new_school uuid;
begin
  for r in
    select p.id from public.profiles p join auth.users u on u.id = p.id
    where p.school_id is null and u.email_confirmed_at is not null and p.role <> 'blocked'
  loop
    insert into public.school_settings default values returning school_id into new_school;
    update public.profiles set school_id = new_school, role = 'admin' where id = r.id;
  end loop;
end;
$$;
