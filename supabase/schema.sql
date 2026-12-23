create extension if not exists "uuid-ossp";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text not null,
  batch text not null default 'General',
  role text not null default 'student' check (role in ('student', 'admin')),
  is_paid boolean not null default false,
  payment_ref text,
  payment_batch text,
  current_session_id text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists payment_batch text;
alter table public.profiles drop constraint if exists profiles_payment_batch_check;
alter table public.profiles add constraint profiles_payment_batch_check
check (payment_batch is null or btrim(payment_batch) <> '');

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  chapter text,
  subject text not null,
  batch text not null,
  storage_path text not null,
  total_pages int not null default 1 check (total_pages > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.portal_settings (
  id int primary key default 1 check (id = 1),
  institute_name text not null default 'Raju Sir''s Pathshala',
  teacher_name text not null default 'Raju Sir',
  upi_id text not null default 'teacher@upi',
  qr_image_url text,
  batches jsonb not null default '[{"name":"Sanskrit Foundation","fee":1499},{"name":"Sanskrit Grammar Mastery","fee":1999},{"name":"Sanskrit Literature & Exam","fee":2499}]'::jsonb
);
alter table public.portal_settings add column if not exists batches jsonb;
update public.portal_settings set batches = '[{"name":"Sanskrit Foundation","fee":1499},{"name":"Sanskrit Grammar Mastery","fee":1999},{"name":"Sanskrit Literature & Exam","fee":2499}]'::jsonb where batches is null;
alter table public.portal_settings alter column batches set not null;
insert into public.portal_settings (id) values (1) on conflict do nothing;
alter table public.portal_settings alter column institute_name set default 'Raju Sir''s Pathshala';
alter table public.portal_settings alter column teacher_name set default 'Raju Sir';
update public.portal_settings
set institute_name = case when institute_name = 'Raju Sir''s Pathshala' then 'Raju Sir''s PathshalaRaju Sir''s Pathshala' else institute_name end,
    teacher_name = case when teacher_name = 'Lead Educator' then 'Raju Sir' else teacher_name end
where id = 1;

alter table public.profiles enable row level security;
alter table public.notes enable row level security;
alter table public.portal_settings enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.is_paid()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'student' and is_paid = true
  );
$$;

drop policy if exists "Paid students can download raw notes" on storage.objects;
create policy "Paid students can download raw notes" on storage.objects
for select using (bucket_id = 'raw-notes' and public.is_paid());

create or replace function public.delete_student_account(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can delete student accounts.';
  end if;
  if exists (
    select 1 from public.profiles
    where id = target_user_id and role = 'admin'
  ) then
    raise exception 'Administrator accounts cannot be deleted here.';
  end if;
  delete from public.profiles where id = target_user_id;
  delete from auth.users where id = target_user_id;
end;
$$;
revoke all on function public.delete_student_account(uuid) from public;
grant execute on function public.delete_student_account(uuid) to authenticated;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
for select using ((select auth.uid()) = id or public.is_admin());

drop policy if exists "Users can update own safe fields" on public.profiles;
create policy "Users can update own safe fields" on public.profiles
for update using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile" on public.profiles
for update using (public.is_admin()) with check (public.is_admin());

create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if session_user <> 'postgres' and not public.is_admin() then
    new.role := old.role;
    new.is_paid := old.is_paid;
    new.full_name := old.full_name;
    new.phone := old.phone;
    new.email := old.email;
    new.batch := old.batch;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_profile_protection on public.profiles;
create trigger enforce_profile_protection
before update on public.profiles
for each row execute function public.protect_profile_sensitive_columns();

create or replace function public.claim_session(session_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or session_token is null or length(session_token) < 20 then
    raise exception 'Invalid session claim';
  end if;
  update public.profiles
  set current_session_id = session_token
  where id = auth.uid();
end;
$$;

create or replace function public.release_session(session_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set current_session_id = null
  where id = auth.uid() and current_session_id = session_token;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, email, batch)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Student'),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'batch', 'General')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

drop policy if exists "Paid students can view batch notes" on public.notes;
create policy "Paid students can view batch notes" on public.notes
for select using (
  notes.subject ilike '%Sanskrit%' and (public.is_admin() or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_paid = true
      and (p.batch = notes.batch or notes.batch = 'All')
  ))
);

drop policy if exists "Admins can manage notes" on public.notes;
create policy "Admins can manage notes" on public.notes
for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Anyone can read portal settings" on public.portal_settings;
create policy "Anyone can read portal settings" on public.portal_settings
for select using (true);

drop policy if exists "Admins can update portal settings" on public.portal_settings;
create policy "Admins can update portal settings" on public.portal_settings
for update using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('raw-notes', 'raw-notes', false, 52428800, array['application/pdf'])
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portal-assets', 'portal-assets', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true;

drop policy if exists "Admins can upload raw notes" on storage.objects;
create policy "Admins can upload raw notes" on storage.objects
for insert with check (bucket_id = 'raw-notes' and public.is_admin());

drop policy if exists "Admins can download raw notes" on storage.objects;
create policy "Admins can download raw notes" on storage.objects
for select using (bucket_id = 'raw-notes' and public.is_admin());

drop policy if exists "Admins can delete raw notes" on storage.objects;
create policy "Admins can delete raw notes" on storage.objects
for delete using (bucket_id = 'raw-notes' and public.is_admin());

drop policy if exists "Admins can manage portal assets" on storage.objects;
create policy "Admins can manage portal assets" on storage.objects
for all using (bucket_id = 'portal-assets' and public.is_admin())
with check (bucket_id = 'portal-assets' and public.is_admin());
