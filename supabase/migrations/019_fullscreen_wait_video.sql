-- =====================================================================
-- Step 19: Fullscreen mode — gallery ka video poora chale, phir agla box
-- SQL Editor → New query → ye poora paste karo → Run
-- (Pehle migration 018 chala hona chahiye)
-- =====================================================================

alter table public.school_settings
  add column if not exists fullscreen_wait_video boolean not null default true;

-- Check: sab schools mein true (= video poora chalega)
select id, school_name, display_mode, fullscreen_seconds, fullscreen_wait_video
from public.school_settings order by id;
