-- =====================================================================
-- Step 3: Image / PDF upload
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- ---------- 1. Notice mein file ki jaankari ----------
alter table public.notices add column if not exists media_kind text
  check (media_kind in ('image', 'pdf'));
alter table public.notices add column if not exists media_path text;  -- storage ke andar ka path
alter table public.notices add column if not exists media_url text;   -- TV ke liye public link
alter table public.notices add column if not exists media_name text;  -- original file ka naam

-- ---------- 2. Storage bucket ----------
-- public = true → TV bina login ke image/PDF dekh sakta hai
-- 30 MB = PDF ki limit; image ki 20 MB limit app check karta hai
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'notice-media',
  'notice-media',
  true,
  31457280,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- ---------- 3. Kaun upload / delete kar sakta hai ----------
-- Upload: sirf approved teacher/admin, aur sirf apne folder (<user id>/...) mein
drop policy if exists "notice-media: staff uploads" on storage.objects;
create policy "notice-media: staff uploads" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'notice-media'
    and public.is_staff()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Delete: apni file, ya admin kisi ki bhi
drop policy if exists "notice-media: owner or admin deletes" on storage.objects;
create policy "notice-media: owner or admin deletes" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'notice-media'
    and (owner_id = (select auth.uid())::text or public.is_admin())
  );
