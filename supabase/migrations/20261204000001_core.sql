-- =====================================================================
-- AQUA ORIGIN — Core schema
-- Enums, organizations, profiles, permissions, settings, ID sequences,
-- audit log.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type public.app_role as enum (
  'super_admin', 'admin', 'field_officer', 'verifier', 'farmer',
  'buyer', 'procurement_staff', 'plant_manager'
);

create type public.account_status as enum ('pending', 'approved', 'rejected', 'suspended');

create type public.verification_status as enum (
  'pending', 'approved', 'rejected', 'correction_requested'
);

create type public.org_type as enum (
  'platform', 'buyer', 'exporter', 'processing_plant', 'procurement_company', 'field_agency'
);

create type public.ownership_type as enum ('owned', 'leased');

create type public.culture_status as enum ('planned', 'active', 'harvesting', 'completed', 'abandoned');

create type public.culture_stage as enum ('initial', 'mid', 'final', 'other');

create type public.payment_status as enum ('pending', 'partially_paid', 'paid', 'cancelled');

create type public.lot_status as enum ('received', 'accepted', 'partially_accepted', 'rejected');

create type public.batch_status as enum ('in_progress', 'completed', 'cancelled');

create type public.package_status as enum ('active', 'deactivated');

create type public.verifiable_entity as enum ('farmer', 'farm', 'pond', 'culture', 'harvest');

-- ---------------------------------------------------------------------
-- Collision-safe human-readable IDs (sequence backed, never reused)
-- ---------------------------------------------------------------------
create sequence public.seq_org;
create sequence public.seq_user;
create sequence public.seq_farmer;
create sequence public.seq_farm;
create sequence public.seq_pond;
create sequence public.seq_culture;
create sequence public.seq_harvest;
create sequence public.seq_procurement;
create sequence public.seq_lot;
create sequence public.seq_batch;
create sequence public.seq_package;

create or replace function public.make_code(prefix text, seq regclass)
returns text
language sql
volatile
set search_path = public
as $$
  select prefix || '-' || lpad(nextval(seq)::text, 6, '0');
$$;

-- Unpredictable public token for QR codes (URL-safe, 22 chars, 128 bits)
create or replace function public.make_public_token()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select translate(rtrim(encode(gen_random_bytes(16), 'base64'), '='), '+/', '-_');
$$;

-- ---------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------
create table public.organizations (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique default public.make_code('AO-ORG', 'public.seq_org'),
  name          text not null,
  org_type      public.org_type not null,
  status        public.account_status not null default 'pending',
  contact_name  text,
  contact_email text,
  contact_phone text,
  address       text,
  district      text,
  state         text default 'Andhra Pradesh',
  gst_number    text,
  created_by    uuid,
  approved_by   uuid,
  approved_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  code             text not null unique default public.make_code('AO-USR', 'public.seq_user'),
  full_name        text not null,
  email            text,
  phone            text,
  role             public.app_role not null,
  status           public.account_status not null default 'pending',
  organization_id  uuid references public.organizations(id),
  district         text,
  approved_by      uuid references public.profiles(id),
  approved_at      timestamptz,
  rejection_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on public.profiles (role, status);
create index on public.profiles (organization_id);

-- Admins can be scoped to specific organizations
create table public.admin_org_assignments (
  admin_id        uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  assigned_by     uuid references public.profiles(id),
  assigned_at     timestamptz not null default now(),
  primary key (admin_id, organization_id)
);

-- ---------------------------------------------------------------------
-- Permissions (role defaults + per-user overrides controlled by Super Admin)
-- ---------------------------------------------------------------------
create table public.permissions (
  key         text primary key,
  description text not null
);

create table public.role_permissions (
  role           public.app_role not null,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role, permission_key)
);

create table public.user_permission_overrides (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  granted        boolean not null,
  set_by         uuid references public.profiles(id),
  set_at         timestamptz not null default now(),
  primary key (user_id, permission_key)
);

insert into public.permissions (key, description) values
  ('view_sensitive',        'View MPEDA enrolment numbers, ID documents and other sensitive verification data'),
  ('manage_users',          'Approve, reject and create user accounts (non-admin roles)'),
  ('manage_admins',         'Create and manage Admin accounts'),
  ('manage_organizations',  'Approve and manage organizations'),
  ('manage_permissions',    'Change role permissions and user overrides'),
  ('manage_settings',       'Change platform settings and pricing configuration'),
  ('view_audit_log',        'View the audit log'),
  ('view_all_operations',   'View all farmers, ponds, cultures, harvests and supply-chain records'),
  ('approve_culture_overlap','Authorize an exception for overlapping active cultures in one pond'),
  ('deactivate_qr',         'Deactivate or reactivate package QR codes');

insert into public.role_permissions (role, permission_key) values
  ('super_admin','view_sensitive'), ('super_admin','manage_users'), ('super_admin','manage_admins'),
  ('super_admin','manage_organizations'), ('super_admin','manage_permissions'), ('super_admin','manage_settings'),
  ('super_admin','view_audit_log'), ('super_admin','view_all_operations'), ('super_admin','approve_culture_overlap'),
  ('super_admin','deactivate_qr'),
  ('admin','manage_users'), ('admin','view_all_operations'), ('admin','approve_culture_overlap'),
  ('admin','deactivate_qr'),
  ('plant_manager','deactivate_qr');

-- ---------------------------------------------------------------------
-- Platform settings (key/value)
-- ---------------------------------------------------------------------
create table public.platform_settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid references public.profiles(id),
  updated_at  timestamptz not null default now()
);

insert into public.platform_settings (key, value, description) values
  ('public_trace', '{"show_village": false, "show_mandal": true, "show_farmer_first_name": false, "show_pond_code": true}'::jsonb,
   'Controls which origin details are shown on the public QR traceability page'),
  ('pricing', '{"model": "per_transaction", "currency": "INR", "per_procurement_fee": 0, "per_package_fee": 0, "subscription_monthly": 0}'::jsonb,
   'Subscription / transaction pricing configuration'),
  ('branding', '{"public_base_url": "http://localhost:3000"}'::jsonb,
   'Base URL used when generating QR code links');

-- ---------------------------------------------------------------------
-- Auth helper functions (SECURITY DEFINER to avoid RLS recursion)
-- ---------------------------------------------------------------------
create or replace function public.current_profile()
returns public.profiles
language sql stable security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

create or replace function public.auth_role()
returns public.app_role
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and status = 'approved';
$$;

create or replace function public.auth_org()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select organization_id from public.profiles where id = auth.uid() and status = 'approved';
$$;

create or replace function public.is_approved()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(public.auth_role() = 'super_admin', false);
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(public.auth_role() in ('super_admin', 'admin'), false);
$$;

create or replace function public.has_permission(perm text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select case
    when not public.is_approved() then false
    when public.auth_role() = 'super_admin' then true
    else coalesce(
      (select o.granted from public.user_permission_overrides o
        where o.user_id = auth.uid() and o.permission_key = perm),
      exists (select 1 from public.role_permissions rp
               where rp.role = public.auth_role() and rp.permission_key = perm)
    )
  end;
$$;

create or replace function public.my_permissions()
returns text[]
language sql stable security definer
set search_path = public
as $$
  select coalesce(array_agg(p.key order by p.key), '{}')
  from public.permissions p
  where public.has_permission(p.key);
$$;

-- ---------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger trg_org_touch before update on public.organizations
  for each row execute function public.touch_updated_at();
create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   text,
  action      text not null,
  old_data    jsonb,
  new_data    jsonb,
  actor_id    uuid,
  actor_role  public.app_role,
  created_at  timestamptz not null default now()
);
create index on public.audit_log (table_name, record_id);
create index on public.audit_log (created_at desc);

create or replace function public.audit_trigger()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  rec_id text;
begin
  if tg_op = 'DELETE' then
    rec_id := (to_jsonb(old) ->> 'id');
  else
    rec_id := (to_jsonb(new) ->> 'id');
  end if;
  insert into public.audit_log (table_name, record_id, action, old_data, new_data, actor_id, actor_role)
  values (
    tg_table_name, rec_id, tg_op,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
    auth.uid(),
    (select role from public.profiles where id = auth.uid())
  );
  return coalesce(new, old);
end $$;

create or replace function public.block_mutation()
returns trigger language plpgsql as $$
begin
  raise exception '% records are immutable', tg_table_name using errcode = '42501';
end $$;

create trigger trg_audit_immutable before update or delete on public.audit_log
  for each row execute function public.block_mutation();

create trigger trg_audit_org after insert or update or delete on public.organizations
  for each row execute function public.audit_trigger();
create trigger trg_audit_profiles after insert or update or delete on public.profiles
  for each row execute function public.audit_trigger();
create trigger trg_audit_settings after insert or update or delete on public.platform_settings
  for each row execute function public.audit_trigger();
create trigger trg_audit_overrides after insert or update or delete on public.user_permission_overrides
  for each row execute function public.audit_trigger();
create trigger trg_audit_role_perms after insert or update or delete on public.role_permissions
  for each row execute function public.audit_trigger();

-- ---------------------------------------------------------------------
-- New auth user -> profile.
-- Self-registration may only create farmer or field_officer accounts,
-- always in pending status. Privileged accounts are created through the
-- admin server action, which sets app_metadata (not user-editable).
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  requested text := coalesce(new.raw_user_meta_data ->> 'requested_role', 'farmer');
  admin_role text := new.raw_app_meta_data ->> 'role';
  final_role public.app_role;
  final_status public.account_status := 'pending';
  org uuid := nullif(new.raw_app_meta_data ->> 'organization_id', '')::uuid;
begin
  if admin_role is not null then
    final_role := admin_role::public.app_role;
    final_status := coalesce(new.raw_app_meta_data ->> 'status', 'approved')::public.account_status;
  elsif requested in ('farmer', 'field_officer') then
    final_role := requested::public.app_role;
    org := null;
  else
    final_role := 'farmer';
    org := null;
  end if;

  insert into public.profiles (id, full_name, email, phone, role, status, organization_id, district)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'phone',
    final_role,
    final_status,
    org,
    new.raw_user_meta_data ->> 'district'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users can edit their own name/phone, never role/status/org.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  r public.app_role := public.auth_role();
begin
  if auth.uid() is null then
    return new; -- service role / migrations
  end if;
  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.organization_id is distinct from old.organization_id then
    if r = 'super_admin' then
      return new;
    elsif public.has_permission('manage_users')
          and old.role not in ('super_admin', 'admin')
          and new.role not in ('super_admin', 'admin')
          and old.id <> auth.uid() then
      return new;
    elsif public.has_permission('manage_admins') then
      return new;
    else
      raise exception 'Not allowed to change role, status or organization' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();
