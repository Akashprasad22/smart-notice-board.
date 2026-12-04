-- =====================================================================
-- 014: Email OTP verify hote hi account ADMIN ban jaye (approval ki zaroorat nahi)
-- SQL Editor → New query → ye poora paste karo → Run
-- Dobara chalane pe bhi safe hai
-- =====================================================================

-- Jab auth.users mein email pehli baar confirm ho (OTP sahi dala) → profile role = admin
-- Sirf 'pending' wale badlenge — 'blocked' account apne aap admin nahi banega
create or replace function public.promote_on_email_confirm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    update public.profiles
    set role = 'admin'
    where id = new.id and role = 'pending';
  end if;
  return new;
end;
$$;

revoke execute on function public.promote_on_email_confirm() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_confirmed on auth.users;
create trigger on_auth_user_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.promote_on_email_confirm();

-- Jo accounts pehle se email-verified hain par abhi 'pending' mein atke hain → unko bhi admin bana do
update public.profiles p
set role = 'admin'
from auth.users u
where u.id = p.id
  and p.role = 'pending'
  and u.email_confirmed_at is not null;
