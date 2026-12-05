-- =====================================================================
-- AQUA ORIGIN — Farmers, farms, ponds, tenures, cultures, events,
-- harvests, verifications, attachments.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Farmers
-- ---------------------------------------------------------------------
create table public.farmers (
  id                         uuid primary key default gen_random_uuid(),
  code                       text not null unique default public.make_code('AO-FRM', 'public.seq_farmer'),
  profile_id                 uuid unique references public.profiles(id) on delete set null,
  full_name                  text not null,
  mobile                     text not null,
  email                      text,
  address                    text,
  village                    text,
  mandal                     text,
  district                   text not null,
  state                      text not null default 'Andhra Pradesh',
  pincode                    text check (pincode is null or pincode ~ '^[1-9][0-9]{5}$'),
  photo_path                 text,
  identity_verification_status public.verification_status not null default 'pending',
  verification_status        public.verification_status not null default 'pending',
  assigned_field_officer_id  uuid references public.profiles(id),
  created_by                 uuid references public.profiles(id) default auth.uid(),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  constraint farmers_mobile_format check (mobile ~ '^[+0-9 ]{10,15}$')
);
create index on public.farmers (assigned_field_officer_id);
create index on public.farmers (district);
create index on public.farmers (verification_status);

-- Sensitive verification data, separated so RLS can restrict it fully.
create table public.farmer_sensitive (
  farmer_id            uuid primary key references public.farmers(id) on delete cascade,
  mpeda_enrolment_no   text,
  id_document_type     text,
  id_document_number   text,
  id_document_path     text,
  notes                text,
  updated_by           uuid references public.profiles(id) default auth.uid(),
  updated_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Farms
-- ---------------------------------------------------------------------
create table public.farms (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique default public.make_code('AO-FARM', 'public.seq_farm'),
  farmer_id           uuid not null references public.farmers(id),
  name                text not null,
  location_text       text,
  village             text,
  mandal              text,
  district            text not null,
  state               text not null default 'Andhra Pradesh',
  latitude            numeric(9,6) check (latitude between -90 and 90),
  longitude           numeric(9,6) check (longitude between -180 and 180),
  total_area_acres    numeric(10,2) check (total_area_acres > 0),
  ownership_info      text,
  verification_status public.verification_status not null default 'pending',
  created_by          uuid references public.profiles(id) default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on public.farms (farmer_id);

-- ---------------------------------------------------------------------
-- Ponds
-- ---------------------------------------------------------------------
create table public.ponds (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique default public.make_code('AO-PND', 'public.seq_pond'),
  farm_id             uuid not null references public.farms(id),
  farmer_id           uuid not null references public.farmers(id),
  name                text not null,
  latitude            numeric(9,6) not null check (latitude between -90 and 90),
  longitude           numeric(9,6) not null check (longitude between -180 and 180),
  area_acres          numeric(10,2) not null check (area_acres > 0),
  depth_m             numeric(5,2) check (depth_m > 0),
  pond_type           text not null default 'earthen',
  water_source        text,
  water_type          text,          -- freshwater / brackish / saline
  ownership_type      public.ownership_type not null default 'owned',
  is_active           boolean not null default true,
  verification_status public.verification_status not null default 'pending',
  created_by          uuid references public.profiles(id) default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (farm_id, name)
);
create index on public.ponds (farmer_id);
create index on public.ponds (farm_id);

-- Ownership / lease history. Exactly one open tenure per pond.
create table public.pond_tenures (
  id               uuid primary key default gen_random_uuid(),
  pond_id          uuid not null references public.ponds(id),
  ownership_type   public.ownership_type not null,
  holder_farmer_id uuid not null references public.farmers(id),
  lessor_name      text,
  lease_start      date,
  lease_end        date,
  document_path    text,
  effective_from   date not null default current_date,
  effective_to     date,
  recorded_by      uuid references public.profiles(id) default auth.uid(),
  created_at       timestamptz not null default now(),
  check (lease_end is null or lease_start is null or lease_end >= lease_start)
);
create unique index pond_tenures_one_open on public.pond_tenures (pond_id) where effective_to is null;

-- ---------------------------------------------------------------------
-- Cultures (cultivation cycles)
-- ---------------------------------------------------------------------
create table public.cultures (
  id                       uuid primary key default gen_random_uuid(),
  code                     text not null unique default public.make_code('AO-CUL', 'public.seq_culture'),
  pond_id                  uuid not null references public.ponds(id),
  farmer_id                uuid not null references public.farmers(id),
  species                  text not null,          -- vannamei / black_tiger / fish:<name> / other
  culture_type             text not null default 'semi_intensive',
  seed_supplier            text,
  seed_hatchery_code       text,
  seed_quantity            bigint check (seed_quantity > 0),
  stocking_date            date not null,
  stocking_density_per_m2  numeric(8,2) check (stocking_density_per_m2 > 0),
  expected_harvest_date    date,
  actual_harvest_date      date,
  status                   public.culture_status not null default 'active',
  field_officer_id         uuid references public.profiles(id),
  overlap_exception_reason text,
  overlap_exception_by     uuid references public.profiles(id),
  verification_status      public.verification_status not null default 'pending',
  created_by               uuid references public.profiles(id) default auth.uid(),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check (expected_harvest_date is null or expected_harvest_date >= stocking_date),
  check (actual_harvest_date is null or actual_harvest_date >= stocking_date)
);
create index on public.cultures (pond_id, status);
create index on public.cultures (farmer_id);

-- Lifecycle events and inspections (append-style, flexible payload)
create table public.culture_events (
  id           uuid primary key default gen_random_uuid(),
  culture_id   uuid not null references public.cultures(id),
  stage        public.culture_stage not null,
  event_type   text not null,  -- pond_preparation, water_preparation, seed_stocking, water_quality,
                               -- growth_sampling, feed, mortality, health, inspection,
                               -- final_inspection, harvest_readiness, note
  event_date   date not null default current_date,
  data         jsonb not null default '{}'::jsonb,
  remarks      text,
  is_inspection boolean not null default false,
  recorded_by  uuid references public.profiles(id) default auth.uid(),
  created_at   timestamptz not null default now()
);
create index on public.culture_events (culture_id, event_date);

-- ---------------------------------------------------------------------
-- Harvests (partial harvests supported)
-- ---------------------------------------------------------------------
create table public.harvests (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique default public.make_code('AO-HRV', 'public.seq_harvest'),
  culture_id          uuid not null references public.cultures(id),
  farmer_id           uuid not null references public.farmers(id),
  pond_id             uuid not null references public.ponds(id),
  harvest_date        date not null,
  species             text not null,
  quantity_kg         numeric(12,2) not null check (quantity_kg > 0),
  rejected_kg         numeric(12,2) not null default 0 check (rejected_kg >= 0),
  count_per_kg        integer check (count_per_kg > 0),
  size_grade          text,
  quality_grade       text,
  harvest_method      text,
  is_partial          boolean not null default false,
  field_officer_id    uuid references public.profiles(id),
  verification_status public.verification_status not null default 'pending',
  created_by          uuid references public.profiles(id) default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (rejected_kg <= quantity_kg)
);
create index on public.harvests (culture_id);
create index on public.harvests (farmer_id);
create index on public.harvests (harvest_date);

-- ---------------------------------------------------------------------
-- Verification history (append-only, revisioned)
-- ---------------------------------------------------------------------
create table public.verifications (
  id             uuid primary key default gen_random_uuid(),
  entity_type    public.verifiable_entity not null,
  entity_id      uuid not null,
  revision       integer not null,
  status         public.verification_status not null,
  remarks        text,
  evidence_paths text[] not null default '{}',
  gps_checked    boolean,
  verifier_id    uuid not null references public.profiles(id) default auth.uid(),
  verified_at    timestamptz not null default now(),
  unique (entity_type, entity_id, revision),
  check (status = 'approved' or nullif(trim(remarks), '') is not null)
);
create index on public.verifications (entity_type, entity_id);

create trigger trg_verifications_immutable before update or delete on public.verifications
  for each row execute function public.block_mutation();

-- ---------------------------------------------------------------------
-- Attachments (photos / documents in Supabase Storage)
-- ---------------------------------------------------------------------
create table public.attachments (
  id           uuid primary key default gen_random_uuid(),
  entity_type  text not null,  -- farmer, farm, pond, culture, culture_event, harvest, procurement, lot, batch, packaging_run
  entity_id    uuid not null,
  bucket       text not null default 'evidence',
  path         text not null,
  kind         text not null default 'photo' check (kind in ('photo', 'document')),
  caption      text,
  is_public    boolean not null default false,
  latitude     numeric(9,6),
  longitude    numeric(9,6),
  uploaded_by  uuid references public.profiles(id) default auth.uid(),
  created_at   timestamptz not null default now(),
  unique (bucket, path)
);
create index on public.attachments (entity_type, entity_id);

-- ---------------------------------------------------------------------
-- Triggers: updated_at + audit
-- ---------------------------------------------------------------------
create trigger trg_farmers_touch  before update on public.farmers  for each row execute function public.touch_updated_at();
create trigger trg_farms_touch    before update on public.farms    for each row execute function public.touch_updated_at();
create trigger trg_ponds_touch    before update on public.ponds    for each row execute function public.touch_updated_at();
create trigger trg_cultures_touch before update on public.cultures for each row execute function public.touch_updated_at();
create trigger trg_harvests_touch before update on public.harvests for each row execute function public.touch_updated_at();
create trigger trg_sensitive_touch before update on public.farmer_sensitive for each row execute function public.touch_updated_at();

create trigger trg_audit_farmers    after insert or update or delete on public.farmers          for each row execute function public.audit_trigger();
create trigger trg_audit_sensitive  after insert or update or delete on public.farmer_sensitive for each row execute function public.audit_trigger();
create trigger trg_audit_farms      after insert or update or delete on public.farms            for each row execute function public.audit_trigger();
create trigger trg_audit_ponds      after insert or update or delete on public.ponds            for each row execute function public.audit_trigger();
create trigger trg_audit_tenures    after insert or update or delete on public.pond_tenures     for each row execute function public.audit_trigger();
create trigger trg_audit_cultures   after insert or update or delete on public.cultures         for each row execute function public.audit_trigger();
create trigger trg_audit_events     after insert or update or delete on public.culture_events   for each row execute function public.audit_trigger();
create trigger trg_audit_harvests   after insert or update or delete on public.harvests         for each row execute function public.audit_trigger();
create trigger trg_audit_verif      after insert on public.verifications                         for each row execute function public.audit_trigger();
create trigger trg_audit_attach     after insert or update or delete on public.attachments      for each row execute function public.audit_trigger();

-- ---------------------------------------------------------------------
-- Verification locking.
-- * verification_status may only change through the verification
--   functions below (they set a transaction-local flag).
-- * Approved records cannot be edited. They must be reopened
--   (reopen_verification), edited, then re-submitted and re-verified.
-- TG_ARGV lists columns that may still change on an approved record
-- (operational status fields, not traceability facts).
-- ---------------------------------------------------------------------
create or replace function public.guard_verified_record()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  exempt text[] := array['updated_at', 'verification_status', 'identity_verification_status'] || coalesce(tg_argv::text[], '{}');
  old_j jsonb;
  new_j jsonb;
  k text;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.verification_status := 'pending';
      if tg_table_name = 'farmers' then
        new := jsonb_populate_record(new, '{"identity_verification_status": "pending"}'::jsonb);
      end if;
    end if;
    return new;
  end if;

  if tg_table_name = 'farmers'
     and (to_jsonb(new) ->> 'identity_verification_status') is distinct from (to_jsonb(old) ->> 'identity_verification_status')
     and coalesce(current_setting('aqua.verifying', true), '') <> 'on'
     and auth.uid() is not null then
    raise exception 'identity_verification_status can only be changed through the verification workflow'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    if auth.uid() is not null and old.verification_status = 'approved' then
      raise exception 'Verified % records cannot be deleted', tg_table_name using errcode = '42501';
    end if;
    return old;
  end if;

  if new.verification_status is distinct from old.verification_status
     and coalesce(current_setting('aqua.verifying', true), '') <> 'on'
     and auth.uid() is not null then
    raise exception 'verification_status can only be changed through the verification workflow'
      using errcode = '42501';
  end if;

  if old.verification_status = 'approved' and new.verification_status = 'approved' then
    old_j := to_jsonb(old);
    new_j := to_jsonb(new);
    foreach k in array exempt loop
      old_j := old_j - k;
      new_j := new_j - k;
    end loop;
    if old_j is distinct from new_j then
      raise exception 'This % record is verified and locked. Reopen it for re-verification before editing.', tg_table_name
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger trg_farmers_lock  before insert or update or delete on public.farmers
  for each row execute function public.guard_verified_record('assigned_field_officer_id', 'profile_id', 'photo_path');
create trigger trg_farms_lock    before insert or update or delete on public.farms
  for each row execute function public.guard_verified_record();
create trigger trg_ponds_lock    before insert or update or delete on public.ponds
  for each row execute function public.guard_verified_record('is_active');
create trigger trg_cultures_lock before insert or update or delete on public.cultures
  for each row execute function public.guard_verified_record('status', 'actual_harvest_date', 'expected_harvest_date');
create trigger trg_harvests_lock before insert or update or delete on public.harvests
  for each row execute function public.guard_verified_record();

-- Culture events on a completed / verified culture are append-only.
create or replace function public.guard_culture_event()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  c public.cultures;
begin
  if tg_op in ('UPDATE', 'DELETE') and auth.uid() is not null then
    raise exception 'Culture events are append-only; add a correcting event instead' using errcode = '42501';
  end if;
  select * into c from public.cultures where id = new.culture_id;
  if c.status in ('completed', 'abandoned') and new.event_type not in ('note') then
    raise exception 'Culture % is closed; only notes can be added', c.code;
  end if;
  return new;
end $$;

create trigger trg_culture_events_guard before insert or update or delete on public.culture_events
  for each row execute function public.guard_culture_event();

-- ---------------------------------------------------------------------
-- Consistency triggers
-- ---------------------------------------------------------------------

-- Pond.farmer_id must match the farm's farmer; open an initial tenure.
create or replace function public.pond_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  select farmer_id into new.farmer_id from public.farms where id = new.farm_id;
  if new.farmer_id is null then
    raise exception 'Farm % not found', new.farm_id;
  end if;
  return new;
end $$;

create trigger trg_pond_before_write before insert or update of farm_id on public.ponds
  for each row execute function public.pond_before_write();

create or replace function public.pond_after_insert()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.pond_tenures (pond_id, ownership_type, holder_farmer_id, effective_from, recorded_by)
  values (new.id, new.ownership_type, new.farmer_id, coalesce(new.created_at::date, current_date), auth.uid());
  return new;
end $$;

create trigger trg_pond_after_insert after insert on public.ponds
  for each row execute function public.pond_after_insert();

-- Record a change of ownership / lease (closes the open tenure, keeps history)
create or replace function public.change_pond_tenure(
  p_pond_id uuid,
  p_ownership_type public.ownership_type,
  p_lessor_name text default null,
  p_lease_start date default null,
  p_lease_end date default null,
  p_effective_from date default current_date,
  p_document_path text default null
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  t_id uuid;
  p public.ponds;
begin
  select * into p from public.ponds where id = p_pond_id for update;
  if not found then
    raise exception 'Pond not found or not accessible';
  end if;
  if p_ownership_type = 'leased' and nullif(trim(p_lessor_name), '') is null then
    raise exception 'Lessor name is required for a leased pond';
  end if;
  update public.pond_tenures set effective_to = p_effective_from
   where pond_id = p_pond_id and effective_to is null;
  insert into public.pond_tenures (pond_id, ownership_type, holder_farmer_id, lessor_name, lease_start, lease_end,
                                   effective_from, document_path)
  values (p_pond_id, p_ownership_type, p.farmer_id, p_lessor_name, p_lease_start, p_lease_end,
          p_effective_from, p_document_path)
  returning id into t_id;
  -- ownership_type on the pond is an operational mirror of the open tenure
  perform set_config('aqua.verifying', 'on', true);
  update public.ponds set ownership_type = p_ownership_type,
         verification_status = case when verification_status = 'approved' then 'pending' else verification_status end
   where id = p_pond_id;
  perform set_config('aqua.verifying', 'off', true);
  return t_id;
end $$;

-- Culture: derive farmer, prevent overlapping in-progress cycles per pond.
create or replace function public.culture_before_write()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  clash text;
begin
  select farmer_id into new.farmer_id from public.ponds where id = new.pond_id;
  if new.farmer_id is null then
    raise exception 'Pond % not found', new.pond_id;
  end if;

  if new.status in ('planned', 'active', 'harvesting') then
    select code into clash from public.cultures
     where pond_id = new.pond_id
       and id <> new.id
       and status in ('planned', 'active', 'harvesting')
     limit 1;
    if clash is not null then
      if nullif(trim(new.overlap_exception_reason), '') is null then
        raise exception 'Pond already has an in-progress culture (%). Complete it or record an authorized overlap exception.', clash
          using errcode = '23P01';
      end if;
      if tg_op = 'INSERT' or new.overlap_exception_reason is distinct from old.overlap_exception_reason then
        if auth.uid() is not null and not public.has_permission('approve_culture_overlap') then
          raise exception 'You are not authorized to approve an overlapping culture exception' using errcode = '42501';
        end if;
        new.overlap_exception_by := auth.uid();
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger trg_culture_before_write before insert or update of pond_id, status, overlap_exception_reason on public.cultures
  for each row execute function public.culture_before_write();

-- Harvest: derive farmer/pond/species from culture and advance culture status.
create or replace function public.harvest_before_write()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  c public.cultures;
begin
  select * into c from public.cultures where id = new.culture_id;
  if not found then
    raise exception 'Culture % not found', new.culture_id;
  end if;
  if tg_op = 'INSERT' and c.status not in ('active', 'harvesting') then
    raise exception 'Harvests can only be recorded for active cultures (culture % is %)', c.code, c.status;
  end if;
  if new.harvest_date < c.stocking_date then
    raise exception 'Harvest date cannot be before stocking date (%)', c.stocking_date;
  end if;
  new.farmer_id := c.farmer_id;
  new.pond_id := c.pond_id;
  new.species := coalesce(nullif(new.species, ''), c.species);
  return new;
end $$;

create trigger trg_harvest_before_write before insert or update of culture_id, harvest_date on public.harvests
  for each row execute function public.harvest_before_write();

create or replace function public.harvest_after_insert()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  update public.cultures
     set status = case when new.is_partial then 'harvesting'::public.culture_status else 'completed'::public.culture_status end,
         actual_harvest_date = greatest(coalesce(actual_harvest_date, new.harvest_date), new.harvest_date)
   where id = new.culture_id and status in ('active', 'harvesting');
  return new;
end $$;

create trigger trg_harvest_after_insert after insert on public.harvests
  for each row execute function public.harvest_after_insert();

-- ---------------------------------------------------------------------
-- Verification workflow functions
-- ---------------------------------------------------------------------
create or replace function public.entity_table(e public.verifiable_entity)
returns text language sql immutable as $$
  select case e
    when 'farmer' then 'farmers' when 'farm' then 'farms' when 'pond' then 'ponds'
    when 'culture' then 'cultures' when 'harvest' then 'harvests' end;
$$;

create or replace function public.verify_record(
  p_entity public.verifiable_entity,
  p_entity_id uuid,
  p_status public.verification_status,
  p_remarks text default null,
  p_evidence_paths text[] default '{}',
  p_gps_checked boolean default null
) returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  r public.app_role := public.auth_role();
  tbl text := public.entity_table(p_entity);
  creator uuid;
  current_status public.verification_status;
  next_rev integer;
  v_id uuid;
begin
  if r is null or r not in ('verifier', 'admin', 'super_admin') then
    raise exception 'Only verification personnel can verify records' using errcode = '42501';
  end if;
  if p_status = 'pending' then
    raise exception 'Use approved, rejected or correction_requested';
  end if;

  execute format('select created_by, verification_status from public.%I where id = $1 for update', tbl)
    into creator, current_status using p_entity_id;
  if current_status is null then
    raise exception '% % not found', p_entity, p_entity_id;
  end if;
  if current_status = 'approved' then
    raise exception 'Record is already approved. Reopen it to re-verify.';
  end if;
  if creator = auth.uid() and r = 'verifier' then
    raise exception 'You cannot verify a record you created' using errcode = '42501';
  end if;
  if p_entity = 'farmer' and exists (select 1 from public.farmers where id = p_entity_id and profile_id = auth.uid()) then
    raise exception 'You cannot verify your own registration' using errcode = '42501';
  end if;

  select coalesce(max(revision), 0) + 1 into next_rev
    from public.verifications where entity_type = p_entity and entity_id = p_entity_id;

  insert into public.verifications (entity_type, entity_id, revision, status, remarks, evidence_paths, gps_checked, verifier_id)
  values (p_entity, p_entity_id, next_rev, p_status, p_remarks, coalesce(p_evidence_paths, '{}'), p_gps_checked, auth.uid())
  returning id into v_id;

  perform set_config('aqua.verifying', 'on', true);
  execute format('update public.%I set verification_status = $1 where id = $2', tbl) using p_status, p_entity_id;
  if p_entity = 'farmer' then
    update public.farmers set identity_verification_status = p_status where id = p_entity_id;
  end if;
  perform set_config('aqua.verifying', 'off', true);
  return v_id;
end $$;

-- Re-submit a record after corrections (creator, assigned officer or staff)
create or replace function public.submit_for_verification(p_entity public.verifiable_entity, p_entity_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  tbl text := public.entity_table(p_entity);
  current_status public.verification_status;
  n integer;
begin
  -- runs as invoker: RLS decides whether the caller can update this row
  execute format('select verification_status from public.%I where id = $1', tbl) into current_status using p_entity_id;
  if current_status is null then
    raise exception 'Record not found or not accessible';
  end if;
  if current_status = 'approved' then
    raise exception 'Record is already approved';
  end if;
  perform set_config('aqua.verifying', 'on', true);
  execute format('update public.%I set verification_status = ''pending'' where id = $1', tbl) using p_entity_id;
  get diagnostics n = row_count;
  perform set_config('aqua.verifying', 'off', true);
  if n = 0 then
    raise exception 'Not allowed to resubmit this record' using errcode = '42501';
  end if;
end $$;

-- Reopen an approved record for correction (new revision, history kept)
create or replace function public.reopen_verification(p_entity public.verifiable_entity, p_entity_id uuid, p_reason text)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  next_rev integer;
  v_id uuid;
  n integer;
begin
  if coalesce(public.auth_role() not in ('verifier', 'admin', 'super_admin'), true) then
    raise exception 'Not allowed to reopen verified records' using errcode = '42501';
  end if;
  if nullif(trim(p_reason), '') is null then
    raise exception 'A reason is required to reopen a verified record';
  end if;
  perform set_config('aqua.verifying', 'on', true);
  execute format('update public.%I set verification_status = ''correction_requested'' where id = $1 and verification_status = ''approved''',
                 public.entity_table(p_entity)) using p_entity_id;
  get diagnostics n = row_count;
  perform set_config('aqua.verifying', 'off', true);
  if n = 0 then
    raise exception 'Only approved records can be reopened';
  end if;
  -- record the reopen as a correction request in the history
  select coalesce(max(revision), 0) + 1 into next_rev from public.verifications
   where entity_type = p_entity and entity_id = p_entity_id;
  insert into public.verifications (entity_type, entity_id, revision, status, remarks, verifier_id)
  values (p_entity, p_entity_id, next_rev, 'correction_requested', 'REOPENED: ' || p_reason, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Harvest balances (quantity accounting). Procurements defined later;
-- this view is (re)created in the supply-chain migration.
-- ---------------------------------------------------------------------
