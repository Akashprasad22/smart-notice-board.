-- =====================================================================
-- Step 3a: naya "festival" category (Diwali, Holi, Eid, Christmas...)
-- SQL Editor → New query → paste → Run
-- =====================================================================

alter table public.notices drop constraint if exists notices_category_check;

alter table public.notices
  add constraint notices_category_check
  check (category in ('event', 'festival', 'exam', 'holiday', 'result', 'sports', 'urgent', 'general'));
