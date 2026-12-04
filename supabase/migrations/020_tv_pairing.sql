-- =====================================================================
-- Step 20: TV Pairing Code — TV ko chhue bina school se jodo
--   • TV (exe / /display) pe 6 number ka code dikhta hai
--   • Admin Panel → 📺 Screen → Connect TV mein code daalo → TV us school ka ho gaya
--   • Disconnect → TV phir se naya code dikhata hai
-- SQL Editor → New query → ye poora paste karo → Run
-- (Migration 015 pehle chala hona chahiye. Dobara chalane pe bhi safe hai.)
-- =====================================================================

create table if not exists public.tv_devices (
  device_id uuid primary key,                -- TV ka apna secret id (TV ke andar save)
  pair_code text,                            -- abhi dikh raha code (jud jaane ke baad null)
  code_expires_at timestamptz,
  school_id uuid references public.school_settings (school_id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  paired_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create unique index if not exists tv_devices_code_key on public.tv_devices (pair_code) where pair_code is not null;
create index if not exists tv_devices_school_idx on public.tv_devices (school_id);

alter table public.tv_devices enable row level security;

-- Admin: sirf apne school ke TV dekhe / naam badle / disconnect kare
-- (TV khud table nahi padhta — sirf neeche wale functions se)
drop policy if exists "tv devices: admin reads own" on public.tv_devices;
create policy "tv devices: admin reads own" on public.tv_devices for select to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()));

drop policy if exists "tv devices: admin updates own" on public.tv_devices;
create policy "tv devices: admin updates own" on public.tv_devices for update to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()))
  with check (public.is_admin() and school_id = (select public.my_school_id()));

drop policy if exists "tv devices: admin disconnects own" on public.tv_devices;
create policy "tv devices: admin disconnects own" on public.tv_devices for delete to authenticated
  using (public.is_admin() and school_id = (select public.my_school_id()));

grant select, update (name), delete on public.tv_devices to authenticated;

-- ---------------------------------------------------------------------
-- TV har kuch second mein ye bulata hai:
--   jud gaya ho → school_id milta hai
--   nahi juda   → code milta hai (purana ho gaya to naya)
-- ---------------------------------------------------------------------
create or replace function public.tv_pair_start(p_device uuid)
returns table (code text, expires_at timestamptz, school_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.tv_devices;
  new_code text;
begin
  if p_device is null then
    raise exception 'device id required';
  end if;

  -- Purane, kabhi na jude TV saaf (1 din se zyada)
  delete from public.tv_devices t
  where t.school_id is null and t.last_seen_at < now() - interval '1 day' and t.device_id <> p_device;

  insert into public.tv_devices (device_id) values (p_device) on conflict (device_id) do nothing;
  select * into d from public.tv_devices t where t.device_id = p_device for update;

  if d.school_id is not null then
    update public.tv_devices t set last_seen_at = now() where t.device_id = p_device;
    return query select null::text, null::timestamptz, d.school_id;
    return;
  end if;

  if d.pair_code is null or d.code_expires_at is null or d.code_expires_at < now() then
    loop
      new_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
      exit when not exists (select 1 from public.tv_devices t where t.pair_code = new_code);
    end loop;
    update public.tv_devices t
    set pair_code = new_code, code_expires_at = now() + interval '30 minutes', last_seen_at = now()
    where t.device_id = p_device
    returning * into d;
  else
    update public.tv_devices t set last_seen_at = now() where t.device_id = p_device;
  end if;

  return query select d.pair_code, d.code_expires_at, null::uuid;
end;
$$;

grant execute on function public.tv_pair_start(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Admin code daale → TV uske school se jud jaye
-- ---------------------------------------------------------------------
create or replace function public.tv_pair_claim(p_code text, p_name text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_school uuid := public.my_school_id();
  clean text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g');
  dev uuid;
begin
  if not public.is_admin() or my_school is null then
    raise exception 'Only a school admin can connect a TV';
  end if;
  if char_length(clean) <> 6 then
    raise exception 'Enter the 6-digit code shown on the TV';
  end if;

  update public.tv_devices t
  set school_id = my_school,
      paired_at = now(),
      pair_code = null,
      code_expires_at = null,
      name = left(coalesce(nullif(trim(p_name), ''), 'TV'), 60)
  where t.pair_code = clean and t.code_expires_at > now() and t.school_id is null
  returning t.device_id into dev;

  if dev is null then
    raise exception 'Code not found or expired — check the number on the TV';
  end if;
  return dev;
end;
$$;

revoke execute on function public.tv_pair_claim(text, text) from anon, public;
grant execute on function public.tv_pair_claim(text, text) to authenticated;

-- Check: table bani + function chal raha (ek test code banega, phir mita diya)
select code is not null as code_works from public.tv_pair_start('00000000-0000-0000-0000-000000000000');
delete from public.tv_devices where device_id = '00000000-0000-0000-0000-000000000000';
