-- =====================================================================
-- Step 2b: Teacher self sign-up + admin approval
-- SQL Editor → New query → ye poora paste karo → Run
-- =====================================================================

-- Profile mein email bhi rakho, taaki admin ko "Teachers" list mein dikhe
alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

-- Jin users ki profile nahi bani (trigger se pehle bane), unki bhi bana do
insert into public.profiles (id, full_name, email)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', u.email), u.email
from auth.users u
on conflict (id) do nothing;

-- Naya sign-up → profile (role = pending) apne aap, naam + email ke saath
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), new.email),
    new.email
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
