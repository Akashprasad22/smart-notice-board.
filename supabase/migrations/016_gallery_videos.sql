-- =====================================================================
-- Step 16: Photo Gallery mein VIDEO bhi (MP4 / WEBM / MOV)
-- SQL Editor → New query → ye poora paste karo → Run
-- (Table mein koi badlaav nahi — file ka extension batata hai ki video hai)
-- =====================================================================

-- Storage bucket: video types allow karo, limit 50 MB (Supabase free plan ki max)
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/pdf',
      'video/mp4', 'video/webm', 'video/quicktime'
    ]
where id = 'notice-media';

-- Check: niche 50 MB aur video types dikhne chahiye
select id, file_size_limit, allowed_mime_types from storage.buckets where id = 'notice-media';
