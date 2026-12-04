-- =====================================================================
-- Default split-screen layout: saada /display (bina screen link) wale TV
-- Admin Panel → 🖥️ Screens → 🪟 Split Screen → "Save & show on TV"
-- SQL Editor → New query → paste → Run
-- =====================================================================

alter table public.school_settings add column if not exists default_layout text not null default 'full';
alter table public.school_settings add column if not exists default_zones text[] not null default '{}';

alter table public.school_settings drop constraint if exists school_settings_default_layout_check;
alter table public.school_settings
  add constraint school_settings_default_layout_check
  check (default_layout in ('full', 'split', 'main_side', 'three'));
