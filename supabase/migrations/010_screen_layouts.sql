-- =====================================================================
-- Split screen: har TV ka layout (full / split / main+side / 3 columns)
-- aur har hisse (zone) mein kya chale
-- SQL Editor → New query → paste → Run
-- =====================================================================

alter table public.screens add column if not exists layout text not null default 'full';
alter table public.screens add column if not exists zones text[] not null default '{}';

alter table public.screens drop constraint if exists screens_layout_check;
alter table public.screens
  add constraint screens_layout_check check (layout in ('full', 'split', 'main_side', 'three'));

-- Activity log: layout badla to bhi likho (migration 008 ka trigger sirf name/location dekhta tha)
drop trigger if exists screens_audit on public.screens;
create trigger screens_audit after insert or delete or update of name, location, layout, zones on public.screens
  for each row execute function public.audit_simple();
