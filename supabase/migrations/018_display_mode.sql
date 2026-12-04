-- =====================================================================
-- Step 18: TV Screen mode — saare box ek saath, ya ek-ek box fullscreen (loop)
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

alter table public.school_settings
  add column if not exists display_mode text not null default 'board';

alter table public.school_settings
  add column if not exists fullscreen_seconds integer not null default 5;

alter table public.school_settings drop constraint if exists school_settings_display_mode_check;
alter table public.school_settings
  add constraint school_settings_display_mode_check check (display_mode in ('board', 'fullscreen'));

alter table public.school_settings drop constraint if exists school_settings_fullscreen_seconds_check;
alter table public.school_settings
  add constraint school_settings_fullscreen_seconds_check check (fullscreen_seconds between 3 and 60);

-- Check: har school ka mode (shuru mein sab 'board' = jaise abhi dikhta hai)
select id, school_name, display_mode, fullscreen_seconds from public.school_settings order by id;
