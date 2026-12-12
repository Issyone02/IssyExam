-- =====================================================================
-- Learnintell Â· Phase 1 Â· Core schema v1
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text,
  full_name       text,
  institution     text,
  academic_level  text,
  field_of_study  text,
  role            text not null default 'student' check (role in ('student','admin')),
  status          text not null default 'active'  check (status in ('active','suspended')),
  free_tests_used int  not null default 0 check (free_tests_used >= 0),
  created_at      timestamptz not null default now()
);

-- Editable settings (no hardcoded limits)
create table public.app_settings (
  key         text primary key,
  value       text not null,
  description text,
  updated_at  timestamptz not null default now()
);

insert into public.app_settings (key, value, description) values
  ('free_tests_limit', '5', 'Free exam generations per new user'),
  ('free_max_courses', '1', 'Courses allowed during the free trial')
on conflict (key) do nothing;

-- Access plans (Daily / Weekly / Monthly / anything you add later)
create table public.plans (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null unique,
  duration_days        int  not null check (duration_days > 0),
  max_generations      int  not null check (max_generations > 0),
  max_courses          int  not null check (max_courses > 0),
  daily_generation_cap int  check (daily_generation_cap > 0),   -- null = no daily cap
  price_ngn            numeric(12,2),                           -- optional, not hardcoded
  is_active            boolean not null default true,
  created_at           timestamptz not null default now()
);

-- PLACEHOLDER plans: edit these numbers to whatever you want
insert into public.plans (name, duration_days, max_generations, max_courses) values
  ('Daily',    1, 10, 2),
  ('Weekly',   7, 20, 4),
  ('Monthly', 30, 40, 8)
on conflict (name) do nothing;

-- Access codes you generate and sell
create table public.access_codes (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  plan_id      uuid not null references public.plans(id),
  status       text not null default 'unused' check (status in ('unused','redeemed','revoked')),
  batch_label  text,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  redeemed_by  uuid references public.profiles(id) on delete set null,
  redeemed_at  timestamptz
);
create index on public.access_codes (status);
create index on public.access_codes (plan_id);

-- One row per activated code (or extended code)
create table public.user_access (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  plan_id              uuid references public.plans(id),
  code_id              uuid references public.access_codes(id),
  starts_at            timestamptz not null default now(),
  expires_at           timestamptz not null,
  generations_allowed  int not null,
  generations_used     int not null default 0 check (generations_used >= 0),
  max_courses          int not null,
  daily_generation_cap int,
  created_at           timestamptz not null default now()
);
create index on public.user_access (user_id, expires_at desc);

-- Courses / subjects. access_id null = free-trial course
create table public.courses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  access_id  uuid references public.user_access(id) on delete set null,
  name       text not null check (char_length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);
create index on public.courses (user_id);
create index on public.courses (access_id);

-- Usage ledger: one row per exam generation
create table public.exam_generations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  course_id  uuid references public.courses(id) on delete set null,
  access_id  uuid references public.user_access(id) on delete set null,
  kind       text not null check (kind in ('free','paid')),
  created_at timestamptz not null default now()
);
create index on public.exam_generations (access_id, created_at);
create index on public.exam_generations (user_id, created_at);

-- ---------------------------------------------------------------------
-- 2. AUTO-CREATE A PROFILE WHEN SOMEONE REGISTERS
-- ---------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, institution, academic_level, field_of_study)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'institution',
    new.raw_user_meta_data->>'academic_level',
    new.raw_user_meta_data->>'field_of_study'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 3. HELPER: IS THE CURRENT USER AN ADMIN?
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- ---------------------------------------------------------------------
-- 4. BUSINESS FUNCTIONS (all limit checks happen here, on the server)
-- ---------------------------------------------------------------------

-- 4a. Create a course (enforces the course limit)
create or replace function public.create_course(p_name text, p_access_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_access public.user_access%rowtype;
  v_count  int;
  v_max    int;
  v_id     uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;

  if p_access_id is not null then
    select * into v_access from public.user_access
     where id = p_access_id and user_id = v_uid and expires_at > now()
     for update;
    if not found then raise exception 'access_not_active'; end if;

    select count(*) into v_count from public.courses where access_id = p_access_id;
    if v_count >= v_access.max_courses then raise exception 'course_limit_reached'; end if;
  else
    select value::int into v_max from public.app_settings where key = 'free_max_courses';
    v_max := coalesce(v_max, 1);

    select count(*) into v_count from public.courses
     where user_id = v_uid and access_id is null;
    if v_count >= v_max then raise exception 'course_limit_reached'; end if;
  end if;

  insert into public.courses (user_id, access_id, name)
  values (v_uid, p_access_id, trim(p_name))
  returning id into v_id;

  return v_id;
end;
$$;

-- 4b. Consume one exam generation (free trial or paid access)
create or replace function public.consume_generation(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_course  public.courses%rowtype;
  v_access  public.user_access%rowtype;
  v_profile public.profiles%rowtype;
  v_limit   int;
  v_today   int;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found or v_profile.status <> 'active' then
    return jsonb_build_object('ok', false, 'reason', 'account_suspended');
  end if;

  select * into v_course from public.courses where id = p_course_id and user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'course_not_found');
  end if;

  if v_course.access_id is not null then
    -- PAID ACCESS
    select * into v_access from public.user_access where id = v_course.access_id for update;

    if v_access.expires_at <= now() then
      return jsonb_build_object('ok', false, 'reason', 'access_expired');
    end if;
    if v_access.generations_used >= v_access.generations_allowed then
      return jsonb_build_object('ok', false, 'reason', 'limit_reached');
    end if;

    if v_access.daily_generation_cap is not null then
      select count(*) into v_today from public.exam_generations
       where access_id = v_access.id
         and (created_at at time zone 'Africa/Lagos')::date = (now() at time zone 'Africa/Lagos')::date;
      if v_today >= v_access.daily_generation_cap then
        return jsonb_build_object('ok', false, 'reason', 'daily_cap_reached');
      end if;
    end if;

    update public.user_access set generations_used = generations_used + 1 where id = v_access.id;
    insert into public.exam_generations (user_id, course_id, access_id, kind)
    values (v_uid, p_course_id, v_access.id, 'paid');

    return jsonb_build_object(
      'ok', true, 'kind', 'paid',
      'remaining', v_access.generations_allowed - v_access.generations_used - 1
    );
  else
    -- FREE TRIAL
    select value::int into v_limit from public.app_settings where key = 'free_tests_limit';
    v_limit := coalesce(v_limit, 5);

    if v_profile.free_tests_used >= v_limit then
      return jsonb_build_object('ok', false, 'reason', 'free_limit_reached');
    end if;

    update public.profiles set free_tests_used = free_tests_used + 1 where id = v_uid;
    insert into public.exam_generations (user_id, course_id, access_id, kind)
    values (v_uid, p_course_id, null, 'free');

    return jsonb_build_object(
      'ok', true, 'kind', 'free',
      'remaining', v_limit - v_profile.free_tests_used - 1
    );
  end if;
end;
$$;

-- 4c. Redeem an access code
--     p_mode: null  -> first purchase / expired (or asks the app to prompt if still active)
--             'extend' -> add time and generations to the current active access
--             'new'    -> start a fresh access period (old one stays usable until it expires)
create or replace function public.redeem_access_code(p_code text, p_mode text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_code       public.access_codes%rowtype;
  v_plan       public.plans%rowtype;
  v_active     public.user_access%rowtype;
  v_has_active boolean;
  v_access_id  uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and status = 'active') then
    return jsonb_build_object('ok', false, 'reason', 'account_suspended');
  end if;
  if p_mode is not null and p_mode not in ('extend', 'new') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode');
  end if;

  select * into v_code from public.access_codes
   where code = upper(trim(p_code))
   for update;

  -- same message for "does not exist" and "already used" so codes can't be probed
  if not found or v_code.status <> 'unused' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;

  select * into v_plan from public.plans where id = v_code.plan_id;

  select * into v_active from public.user_access
   where user_id = v_uid and expires_at > now()
   order by expires_at desc
   limit 1
   for update;
  v_has_active := found;

  if v_has_active and p_mode is null then
    return jsonb_build_object('ok', false, 'reason', 'choice_required');
  end if;

  if v_has_active and p_mode = 'extend' then
    update public.user_access set
      expires_at          = expires_at + make_interval(days => v_plan.duration_days),
      generations_allowed = generations_allowed + v_plan.max_generations,
      max_courses         = greatest(max_courses, v_plan.max_courses)
    where id = v_active.id;
    v_access_id := v_active.id;
  else
    insert into public.user_access
      (user_id, plan_id, code_id, expires_at, generations_allowed, max_courses, daily_generation_cap)
    values
      (v_uid, v_plan.id, v_code.id, now() + make_interval(days => v_plan.duration_days),
       v_plan.max_generations, v_plan.max_courses, v_plan.daily_generation_cap)
    returning id into v_access_id;

    -- first purchase (or after expiry): move free-trial courses onto the new access
    if not v_has_active then
      update public.courses set access_id = v_access_id
       where id in (
         select id from public.courses
          where user_id = v_uid and access_id is null
          order by created_at
          limit v_plan.max_courses
       );
    end if;
  end if;

  update public.access_codes
     set status = 'redeemed', redeemed_by = v_uid, redeemed_at = now()
   where id = v_code.id;

  return jsonb_build_object('ok', true, 'access_id', v_access_id);
end;
$$;

-- 4d. Admin: generate codes in bulk, e.g. LRN-K7QM-2XPD-9TVA
create or replace function public.admin_generate_codes(
  p_plan_id uuid, p_count int, p_batch_label text default null
)
returns table (new_code text)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- no 0/O/1/I
  v_code     text;
  i          int := 0;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_count < 1 or p_count > 500 then raise exception 'count_out_of_range'; end if;
  if not exists (select 1 from public.plans where id = p_plan_id and is_active) then
    raise exception 'plan_not_found';
  end if;

  while i < p_count loop
    v_code := 'LRN';
    for j in 1..12 loop
      if (j - 1) % 4 = 0 then v_code := v_code || '-'; end if;
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % 32), 1);
    end loop;

    begin
      insert into public.access_codes (code, plan_id, batch_label, created_by)
      values (v_code, p_plan_id, p_batch_label, auth.uid());
      i := i + 1;
      new_code := v_code;
      return next;
    exception when unique_violation then
      null;  -- extremely rare duplicate: try again
    end;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. SECURITY: ROW-LEVEL SECURITY + PRIVILEGES
-- ---------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.app_settings     enable row level security;
alter table public.plans            enable row level security;
alter table public.access_codes     enable row level security;
alter table public.user_access      enable row level security;
alter table public.courses          enable row level security;
alter table public.exam_generations enable row level security;

-- profiles
create policy "read own profile (admins read all)" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- app_settings
create policy "read settings" on public.app_settings
  for select to authenticated using (true);
create policy "admin manages settings" on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- plans
create policy "read active plans" on public.plans
  for select to authenticated using (is_active or public.is_admin());
create policy "admin manages plans" on public.plans
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- access_codes: admins only (students can never list codes)
create policy "admin manages codes" on public.access_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- user_access
create policy "read own access" on public.user_access
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- courses (creation only through create_course())
create policy "read own courses" on public.courses
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "rename own courses" on public.courses
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own courses" on public.courses
  for delete to authenticated using (user_id = auth.uid());

-- exam_generations
create policy "read own generations" on public.exam_generations
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Privileges: nothing for anonymous visitors
revoke all on all tables in schema public from anon;

-- Students cannot write to these tables directly (only through the functions above)
revoke insert, update, delete on public.profiles, public.user_access,
                                 public.exam_generations, public.courses from authenticated;

-- Column-level: students may edit only these fields (cannot change role, status, free_tests_used)
grant update (full_name, institution, academic_level, field_of_study) on public.profiles to authenticated;
grant update (name) on public.courses to authenticated;
grant delete on public.courses to authenticated;

-- Function permissions
revoke all on function public.is_admin()                                from public, anon;
revoke all on function public.create_course(text, uuid)                 from public, anon;
revoke all on function public.consume_generation(uuid)                  from public, anon;
revoke all on function public.redeem_access_code(text, text)            from public, anon;
revoke all on function public.admin_generate_codes(uuid, int, text)     from public, anon;

grant execute on function public.is_admin()                             to authenticated;
grant execute on function public.create_course(text, uuid)              to authenticated;
grant execute on function public.consume_generation(uuid)               to authenticated;
grant execute on function public.redeem_access_code(text, text)         to authenticated;
grant execute on function public.admin_generate_codes(uuid, int, text)  to authenticated;

-- ---------------------------------------------------------------------
-- 6. MAKE YOURSELF ADMIN (run AFTER you have registered an account in the app)
--    Replace the email, remove the leading -- and run this line on its own.
-- ---------------------------------------------------------------------
-- update public.profiles set role = 'admin' where email = 'your-email@example.com';