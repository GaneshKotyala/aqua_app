-- =====================================================================
-- AQUA ORIGIN — Procurement, processing, packaging, QR, traceability
-- =====================================================================

-- ---------------------------------------------------------------------
-- Procurements
-- ---------------------------------------------------------------------
create table public.procurements (
  id                        uuid primary key default gen_random_uuid(),
  code                      text not null unique default public.make_code('AO-PRC', 'public.seq_procurement'),
  buyer_org_id              uuid not null references public.organizations(id),
  destination_plant_org_id  uuid references public.organizations(id),
  harvest_id                uuid not null references public.harvests(id),
  culture_id                uuid not null references public.cultures(id),
  pond_id                   uuid not null references public.ponds(id),
  farmer_id                 uuid not null references public.farmers(id),
  species                   text not null,
  product_grade             text,
  count_per_kg              integer check (count_per_kg > 0),
  quantity_kg               numeric(12,2) not null check (quantity_kg > 0),
  price_per_kg              numeric(12,2) not null check (price_per_kg >= 0),
  total_amount              numeric(14,2) generated always as (round(quantity_kg * price_per_kg, 2)) stored,
  amount_paid               numeric(14,2) not null default 0 check (amount_paid >= 0),
  payment_status            public.payment_status not null default 'pending',
  payment_reference         text,
  vehicle_number            text,
  driver_name               text,
  driver_phone              text,
  pickup_location           text,
  procurement_date          date not null default current_date,
  lot_reference             text,
  cancellation_reason       text,
  created_by                uuid references public.profiles(id) default auth.uid(),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  check (amount_paid <= round(quantity_kg * price_per_kg, 2)),
  check (payment_status <> 'cancelled' or nullif(trim(cancellation_reason), '') is not null),
  check (vehicle_number is null or vehicle_number ~ '^[A-Z]{2}[ -]?[0-9]{1,2}[ -]?[A-Z]{0,3}[ -]?[0-9]{1,4}$')
);
create index on public.procurements (harvest_id);
create index on public.procurements (buyer_org_id);
create index on public.procurements (farmer_id);
create index on public.procurements (destination_plant_org_id);
create index on public.procurements (procurement_date);

-- ---------------------------------------------------------------------
-- Incoming lots at processing plants (many procurements -> one lot)
-- ---------------------------------------------------------------------
create table public.incoming_lots (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique default public.make_code('AO-LOT', 'public.seq_lot'),
  plant_org_id     uuid not null references public.organizations(id),
  received_date    date not null default current_date,
  received_kg      numeric(12,2) not null check (received_kg > 0),
  rejected_kg      numeric(12,2) not null default 0 check (rejected_kg >= 0),
  accepted_kg      numeric(12,2) generated always as (received_kg - rejected_kg) stored,
  status           public.lot_status not null default 'received',
  inspection       jsonb not null default '{}'::jsonb,  -- temperature, freshness, antibiotic test, etc.
  inspection_remarks text,
  inspected_by     uuid references public.profiles(id),
  inspected_at     timestamptz,
  created_by       uuid references public.profiles(id) default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (rejected_kg <= received_kg)
);
create index on public.incoming_lots (plant_org_id);

create table public.incoming_lot_sources (
  lot_id         uuid not null references public.incoming_lots(id),
  procurement_id uuid not null references public.procurements(id),
  quantity_kg    numeric(12,2) not null check (quantity_kg > 0),
  created_at     timestamptz not null default now(),
  primary key (lot_id, procurement_id)
);
create index on public.incoming_lot_sources (procurement_id);

-- ---------------------------------------------------------------------
-- Processing batches (split and merge supported via batch_sources)
-- ---------------------------------------------------------------------
create table public.processing_batches (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique default public.make_code('AO-PRB', 'public.seq_batch'),
  plant_org_id        uuid not null references public.organizations(id),
  species             text not null,
  processing_method   text not null,
  product_form        text not null,   -- head_on, headless, peeled, pd, pud, cooked, frozen_block, iqf, other
  grading             text,
  raw_weight_kg       numeric(12,2) not null check (raw_weight_kg > 0),
  processed_weight_kg numeric(12,2) check (processed_weight_kg >= 0),
  rejected_kg         numeric(12,2) not null default 0 check (rejected_kg >= 0),
  wastage_kg          numeric(12,2) not null default 0 check (wastage_kg >= 0),
  processing_date     date not null default current_date,
  operator_name       text,
  activities          jsonb not null default '[]'::jsonb,
  status              public.batch_status not null default 'in_progress',
  created_by          uuid references public.profiles(id) default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (coalesce(processed_weight_kg, 0) + rejected_kg + wastage_kg <= raw_weight_kg)
);
create index on public.processing_batches (plant_org_id);

create table public.batch_sources (
  batch_id    uuid not null references public.processing_batches(id),
  lot_id      uuid not null references public.incoming_lots(id),
  quantity_kg numeric(12,2) not null check (quantity_kg > 0),
  created_at  timestamptz not null default now(),
  primary key (batch_id, lot_id)
);
create index on public.batch_sources (lot_id);

-- ---------------------------------------------------------------------
-- Packaging runs and individual packages (one QR per package)
-- ---------------------------------------------------------------------
create table public.packaging_runs (
  id                 uuid primary key default gen_random_uuid(),
  batch_id           uuid not null references public.processing_batches(id),
  product_name       text not null,
  product_type       text not null,
  net_weight_kg      numeric(10,3) not null check (net_weight_kg > 0),
  package_count      integer not null check (package_count between 1 and 5000),
  packaging_date     date not null default current_date,
  expiry_date        date,
  storage_conditions text,
  public_image_path  text,
  created_by         uuid references public.profiles(id) default auth.uid(),
  created_at         timestamptz not null default now(),
  check (expiry_date is null or expiry_date > packaging_date)
);
create index on public.packaging_runs (batch_id);

create table public.packages (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique default public.make_code('AO-PKG', 'public.seq_package'),
  run_id             uuid not null references public.packaging_runs(id),
  batch_id           uuid not null references public.processing_batches(id),
  public_token       text not null unique default public.make_public_token(),
  status             public.package_status not null default 'active',
  status_reason      text,
  status_changed_by  uuid references public.profiles(id),
  status_changed_at  timestamptz,
  created_at         timestamptz not null default now()
);
create index on public.packages (batch_id);
create index on public.packages (run_id);

create table public.qr_events (
  id          bigint generated always as identity primary key,
  package_id  uuid not null references public.packages(id),
  event       text not null check (event in ('generated', 'deactivated', 'reactivated', 'label_printed', 'downloaded')),
  reason      text,
  actor_id    uuid references public.profiles(id) default auth.uid(),
  created_at  timestamptz not null default now()
);
create index on public.qr_events (package_id);

create table public.qr_scans (
  id          bigint generated always as identity primary key,
  package_id  uuid not null references public.packages(id),
  scanned_at  timestamptz not null default now(),
  user_agent  text,
  source      text
);
create index on public.qr_scans (package_id);
create index on public.qr_scans (scanned_at);

-- ---------------------------------------------------------------------
-- Touch + audit + immutability
-- ---------------------------------------------------------------------
create trigger trg_procurements_touch before update on public.procurements       for each row execute function public.touch_updated_at();
create trigger trg_lots_touch         before update on public.incoming_lots      for each row execute function public.touch_updated_at();
create trigger trg_batches_touch      before update on public.processing_batches for each row execute function public.touch_updated_at();

create trigger trg_audit_procurements after insert or update or delete on public.procurements         for each row execute function public.audit_trigger();
create trigger trg_audit_lots         after insert or update or delete on public.incoming_lots        for each row execute function public.audit_trigger();
create trigger trg_audit_lot_sources  after insert or update or delete on public.incoming_lot_sources for each row execute function public.audit_trigger();
create trigger trg_audit_batches      after insert or update or delete on public.processing_batches   for each row execute function public.audit_trigger();
create trigger trg_audit_batch_src    after insert or update or delete on public.batch_sources        for each row execute function public.audit_trigger();
create trigger trg_audit_runs         after insert or update or delete on public.packaging_runs       for each row execute function public.audit_trigger();
create trigger trg_audit_packages     after update or delete on public.packages                       for each row execute function public.audit_trigger();

-- Lineage links are immutable once written.
create trigger trg_lot_sources_immutable   before update or delete on public.incoming_lot_sources for each row execute function public.block_mutation();
create trigger trg_batch_sources_immutable before update or delete on public.batch_sources        for each row execute function public.block_mutation();
create trigger trg_runs_immutable          before update or delete on public.packaging_runs       for each row execute function public.block_mutation();
create trigger trg_qr_events_immutable     before update or delete on public.qr_events            for each row execute function public.block_mutation();

create or replace function public.guard_package_update()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Packages cannot be deleted; deactivate the QR code instead' using errcode = '42501';
  end if;
  if new.code is distinct from old.code or new.run_id is distinct from old.run_id
     or new.batch_id is distinct from old.batch_id or new.public_token is distinct from old.public_token
     or new.created_at is distinct from old.created_at then
    raise exception 'Package identity and lineage are immutable' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_packages_guard before update or delete on public.packages
  for each row execute function public.guard_package_update();

-- ---------------------------------------------------------------------
-- Balance views (security_invoker => respect caller's RLS)
-- ---------------------------------------------------------------------
create view public.harvest_balances with (security_invoker = true) as
select
  h.id as harvest_id,
  h.code,
  h.quantity_kg as harvested_kg,
  h.rejected_kg,
  coalesce(sum(p.quantity_kg) filter (where p.payment_status <> 'cancelled'), 0) as procured_kg,
  h.quantity_kg - h.rejected_kg
    - coalesce(sum(p.quantity_kg) filter (where p.payment_status <> 'cancelled'), 0) as available_kg
from public.harvests h
left join public.procurements p on p.harvest_id = h.id
group by h.id;

create view public.procurement_balances with (security_invoker = true) as
select
  p.id as procurement_id,
  p.code,
  p.quantity_kg,
  coalesce(sum(s.quantity_kg), 0) as allocated_kg,
  p.quantity_kg - coalesce(sum(s.quantity_kg), 0) as unallocated_kg
from public.procurements p
left join public.incoming_lot_sources s on s.procurement_id = p.id
group by p.id;

create view public.lot_balances with (security_invoker = true) as
select
  l.id as lot_id,
  l.code,
  l.accepted_kg,
  coalesce(sum(b.quantity_kg), 0) as consumed_kg,
  l.accepted_kg - coalesce(sum(b.quantity_kg), 0) as remaining_kg
from public.incoming_lots l
left join public.batch_sources b on b.lot_id = l.id
group by l.id;

create view public.batch_balances with (security_invoker = true) as
select
  b.id as batch_id,
  b.code,
  b.processed_weight_kg,
  coalesce(sum(r.net_weight_kg * r.package_count), 0) as packaged_kg,
  coalesce(b.processed_weight_kg, 0) - coalesce(sum(r.net_weight_kg * r.package_count), 0) as unpackaged_kg
from public.processing_batches b
left join public.packaging_runs r on r.batch_id = b.id
group by b.id;

-- ---------------------------------------------------------------------
-- Procurement integrity (no overselling, derived lineage, lock after use)
-- ---------------------------------------------------------------------
create or replace function public.procurement_before_write()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  h public.harvests;
  already numeric;
  allocated numeric;
begin
  -- serialize concurrent purchases from the same harvest
  select * into h from public.harvests where id = new.harvest_id for update;
  if not found then
    raise exception 'Harvest % not found', new.harvest_id;
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(sum(quantity_kg), 0) into allocated from public.incoming_lot_sources where procurement_id = old.id;
    if allocated > 0 and (new.harvest_id is distinct from old.harvest_id
                          or new.quantity_kg < allocated
                          or new.buyer_org_id is distinct from old.buyer_org_id) then
      raise exception 'Procurement % is already received at a plant; its source and quantity are locked', old.code
        using errcode = '42501';
    end if;
    if allocated > 0 and new.payment_status = 'cancelled' then
      raise exception 'Procurement % is already received at a plant and cannot be cancelled', old.code;
    end if;
    if old.payment_status = 'cancelled' and new.payment_status <> 'cancelled' then
      raise exception 'Cancelled procurements cannot be reinstated; create a new procurement';
    end if;
  end if;

  if tg_op = 'INSERT' or new.harvest_id is distinct from old.harvest_id then
    if h.verification_status <> 'approved' then
      raise exception 'Harvest % is not verified; procurement is only allowed from verified harvests', h.code;
    end if;
    if not exists (select 1 from public.ponds where id = h.pond_id and verification_status = 'approved') then
      raise exception 'The source pond of harvest % is not verified', h.code;
    end if;
  end if;

  -- lineage fields always derived from the harvest (never client supplied)
  new.culture_id := h.culture_id;
  new.pond_id := h.pond_id;
  new.farmer_id := h.farmer_id;
  new.species := h.species;

  if new.payment_status <> 'cancelled' then
    select coalesce(sum(quantity_kg), 0) into already
      from public.procurements
     where harvest_id = new.harvest_id
       and payment_status <> 'cancelled'
       and id <> new.id;
    if already + new.quantity_kg > h.quantity_kg - h.rejected_kg then
      raise exception 'Quantity exceeds available harvest: % kg available, % kg requested',
        (h.quantity_kg - h.rejected_kg - already), new.quantity_kg
        using errcode = '23514';
    end if;
  end if;

  -- payment status consistency
  if new.payment_status <> 'cancelled' then
    new.payment_status := case
      when new.amount_paid <= 0 then 'pending'
      when new.amount_paid >= round(new.quantity_kg * new.price_per_kg, 2) then 'paid'
      else 'partially_paid' end;
  end if;

  if new.destination_plant_org_id is not null and not exists (
      select 1 from public.organizations where id = new.destination_plant_org_id and org_type = 'processing_plant') then
    raise exception 'Destination must be a processing plant organization';
  end if;
  return new;
end $$;

create trigger trg_procurement_before_write before insert or update on public.procurements
  for each row execute function public.procurement_before_write();

-- ---------------------------------------------------------------------
-- Atomic creation functions (run as invoker: RLS applies)
-- ---------------------------------------------------------------------

-- Receive one or more procurements into an incoming lot.
-- p_sources: [{"procurement_id": "...", "quantity_kg": 120.5}, ...]
create or replace function public.create_incoming_lot(
  p_plant_org_id uuid,
  p_received_date date,
  p_received_kg numeric,
  p_rejected_kg numeric,
  p_sources jsonb,
  p_inspection jsonb default '{}'::jsonb,
  p_inspection_remarks text default null
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  lot_id uuid;
  src jsonb;
  pr public.procurements;
  allocated numeric;
  qty numeric;
  st public.lot_status;
begin
  if jsonb_typeof(p_sources) <> 'array' or jsonb_array_length(p_sources) = 0 then
    raise exception 'At least one procurement source is required';
  end if;
  if coalesce(p_rejected_kg, 0) >= p_received_kg then
    st := 'rejected';
  elsif coalesce(p_rejected_kg, 0) > 0 then
    st := 'partially_accepted';
  else
    st := 'accepted';
  end if;

  insert into public.incoming_lots (plant_org_id, received_date, received_kg, rejected_kg, status, inspection,
                                    inspection_remarks, inspected_by, inspected_at)
  values (p_plant_org_id, coalesce(p_received_date, current_date), p_received_kg, coalesce(p_rejected_kg, 0), st,
          coalesce(p_inspection, '{}'::jsonb), p_inspection_remarks, auth.uid(), now())
  returning id into lot_id;

  for src in select * from jsonb_array_elements(p_sources) loop
    qty := (src ->> 'quantity_kg')::numeric;
    select * into pr from public.procurements where id = (src ->> 'procurement_id')::uuid for update;
    if not found then
      raise exception 'Procurement % not found or not accessible', src ->> 'procurement_id';
    end if;
    if pr.payment_status = 'cancelled' then
      raise exception 'Procurement % is cancelled', pr.code;
    end if;
    if pr.destination_plant_org_id is not null and pr.destination_plant_org_id <> p_plant_org_id then
      raise exception 'Procurement % is destined for a different plant', pr.code;
    end if;
    select coalesce(sum(quantity_kg), 0) into allocated from public.incoming_lot_sources where procurement_id = pr.id;
    if allocated + qty > pr.quantity_kg then
      raise exception 'Procurement % has only % kg unallocated', pr.code, pr.quantity_kg - allocated;
    end if;
    insert into public.incoming_lot_sources (lot_id, procurement_id, quantity_kg) values (lot_id, pr.id, qty);
  end loop;

  return lot_id;
end $$;

-- Create a processing batch from one or more lots (merge) or part of a lot (split).
-- p_sources: [{"lot_id": "...", "quantity_kg": 100}, ...]
create or replace function public.create_processing_batch(
  p_plant_org_id uuid,
  p_sources jsonb,
  p_processing_method text,
  p_product_form text,
  p_grading text default null,
  p_processing_date date default current_date,
  p_operator_name text default null,
  p_activities jsonb default '[]'::jsonb
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  b_id uuid;
  src jsonb;
  l public.incoming_lots;
  consumed numeric;
  qty numeric;
  total numeric := 0;
  sp text;
  first_species text;
begin
  if jsonb_typeof(p_sources) <> 'array' or jsonb_array_length(p_sources) = 0 then
    raise exception 'At least one incoming lot is required';
  end if;

  -- validate and determine species
  for src in select * from jsonb_array_elements(p_sources) loop
    qty := (src ->> 'quantity_kg')::numeric;
    if qty is null or qty <= 0 then
      raise exception 'Each source needs a positive quantity_kg';
    end if;
    select * into l from public.incoming_lots where id = (src ->> 'lot_id')::uuid for update;
    if not found then
      raise exception 'Lot % not found or not accessible', src ->> 'lot_id';
    end if;
    if l.plant_org_id <> p_plant_org_id then
      raise exception 'Lot % belongs to a different plant', l.code;
    end if;
    if l.status = 'rejected' then
      raise exception 'Lot % was rejected', l.code;
    end if;
    select coalesce(sum(quantity_kg), 0) into consumed from public.batch_sources where lot_id = l.id;
    if consumed + qty > l.accepted_kg then
      raise exception 'Lot % has only % kg remaining', l.code, l.accepted_kg - consumed;
    end if;
    for sp in
      select distinct p.species from public.incoming_lot_sources s
        join public.procurements p on p.id = s.procurement_id where s.lot_id = l.id
    loop
      if first_species is null then
        first_species := sp;
      elsif first_species <> sp then
        raise exception 'Cannot merge different species (% and %) into one batch', first_species, sp;
      end if;
    end loop;
    total := total + qty;
  end loop;

  insert into public.processing_batches (plant_org_id, species, processing_method, product_form, grading,
                                         raw_weight_kg, processing_date, operator_name, activities)
  values (p_plant_org_id, coalesce(first_species, 'unknown'), p_processing_method, p_product_form, p_grading,
          total, coalesce(p_processing_date, current_date), p_operator_name, coalesce(p_activities, '[]'::jsonb))
  returning id into b_id;

  insert into public.batch_sources (batch_id, lot_id, quantity_kg)
  select b_id, (s ->> 'lot_id')::uuid, sum((s ->> 'quantity_kg')::numeric)
    from jsonb_array_elements(p_sources) s
   group by (s ->> 'lot_id')::uuid;

  return b_id;
end $$;

-- Complete processing: record output weights.
create or replace function public.complete_processing_batch(
  p_batch_id uuid,
  p_processed_weight_kg numeric,
  p_rejected_kg numeric default 0,
  p_wastage_kg numeric default 0
) returns void
language plpgsql
set search_path = public
as $$
declare n integer;
begin
  update public.processing_batches
     set processed_weight_kg = p_processed_weight_kg,
         rejected_kg = coalesce(p_rejected_kg, 0),
         wastage_kg = coalesce(p_wastage_kg, 0),
         status = 'completed'
   where id = p_batch_id and status = 'in_progress';
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'Batch not found, not accessible, or already completed';
  end if;
end $$;

-- Create a packaging run and generate one package (+QR token) per unit.
create or replace function public.create_packaging_run(
  p_batch_id uuid,
  p_product_name text,
  p_product_type text,
  p_net_weight_kg numeric,
  p_package_count integer,
  p_packaging_date date default current_date,
  p_expiry_date date default null,
  p_storage_conditions text default null,
  p_public_image_path text default null
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  b public.processing_batches;
  packaged numeric;
  r_id uuid;
begin
  select * into b from public.processing_batches where id = p_batch_id for update;
  if not found then
    raise exception 'Batch not found or not accessible';
  end if;
  if b.status <> 'completed' or b.processed_weight_kg is null then
    raise exception 'Complete processing (record processed weight) before packaging';
  end if;
  select coalesce(sum(net_weight_kg * package_count), 0) into packaged from public.packaging_runs where batch_id = b.id;
  if packaged + p_net_weight_kg * p_package_count > b.processed_weight_kg then
    raise exception 'Packaging exceeds processed weight: % kg remaining, % kg requested',
      b.processed_weight_kg - packaged, p_net_weight_kg * p_package_count;
  end if;

  insert into public.packaging_runs (batch_id, product_name, product_type, net_weight_kg, package_count,
                                     packaging_date, expiry_date, storage_conditions, public_image_path)
  values (b.id, p_product_name, p_product_type, p_net_weight_kg, p_package_count,
          coalesce(p_packaging_date, current_date), p_expiry_date, p_storage_conditions, p_public_image_path)
  returning id into r_id;

  with created as (
    insert into public.packages (run_id, batch_id)
    select r_id, b.id from generate_series(1, p_package_count)
    returning id
  )
  insert into public.qr_events (package_id, event) select id, 'generated' from created;

  return r_id;
end $$;

-- Deactivate / reactivate a package QR code
create or replace function public.set_package_status(p_package_id uuid, p_active boolean, p_reason text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  pk public.packages;
  plant uuid;
begin
  if not public.has_permission('deactivate_qr') then
    raise exception 'Not allowed to change QR status' using errcode = '42501';
  end if;
  select * into pk from public.packages where id = p_package_id;
  select b.plant_org_id into plant from public.processing_batches b where b.id = pk.batch_id;
  if pk.id is null then
    raise exception 'Package not found';
  end if;
  if public.auth_role() = 'plant_manager' and plant <> public.auth_org() then
    raise exception 'Package belongs to another plant' using errcode = '42501';
  end if;
  if not p_active and nullif(trim(p_reason), '') is null then
    raise exception 'A reason is required to deactivate a QR code';
  end if;
  update public.packages
     set status = case when p_active then 'active'::public.package_status else 'deactivated'::public.package_status end,
         status_reason = p_reason, status_changed_by = auth.uid(), status_changed_at = now()
   where id = p_package_id;
  insert into public.qr_events (package_id, event, reason)
  values (p_package_id, case when p_active then 'reactivated' else 'deactivated' end, p_reason);
end $$;

create or replace function public.log_qr_event(p_package_ids uuid[], p_event text)
returns void
language sql
set search_path = public
as $$
  insert into public.qr_events (package_id, event)
  select p.id, p_event from public.packages p where p.id = any(p_package_ids);
$$;

-- ---------------------------------------------------------------------
-- Traceability engine
-- ---------------------------------------------------------------------

-- Backward trace: package/batch -> every upstream source (internal, RLS applies)
create or replace function public.trace_batch_upstream(p_batch_id uuid)
returns table (
  lot_id uuid, lot_code text, lot_qty_kg numeric,
  procurement_id uuid, procurement_code text, procurement_qty_kg numeric, buyer_org_id uuid,
  harvest_id uuid, harvest_code text, harvest_date date,
  culture_id uuid, culture_code text,
  pond_id uuid, pond_code text,
  farmer_id uuid, farmer_code text
)
language sql stable
set search_path = public
as $$
  select l.id, l.code, bs.quantity_kg,
         p.id, p.code, ls.quantity_kg, p.buyer_org_id,
         h.id, h.code, h.harvest_date,
         c.id, c.code,
         pd.id, pd.code,
         f.id, f.code
  from public.batch_sources bs
  join public.incoming_lots l on l.id = bs.lot_id
  join public.incoming_lot_sources ls on ls.lot_id = l.id
  join public.procurements p on p.id = ls.procurement_id
  join public.harvests h on h.id = p.harvest_id
  join public.cultures c on c.id = h.culture_id
  join public.ponds pd on pd.id = h.pond_id
  join public.farmers f on f.id = h.farmer_id
  where bs.batch_id = p_batch_id
  order by l.code, p.code;
$$;

-- Forward trace (recall): harvest -> every downstream batch and package
create or replace function public.trace_harvest_downstream(p_harvest_id uuid)
returns table (
  procurement_code text, lot_code text, batch_id uuid, batch_code text,
  package_count bigint, active_packages bigint
)
language sql stable
set search_path = public
as $$
  select p.code, l.code, b.id, b.code,
         count(pk.id), count(pk.id) filter (where pk.status = 'active')
  from public.procurements p
  join public.incoming_lot_sources ls on ls.procurement_id = p.id
  join public.incoming_lots l on l.id = ls.lot_id
  join public.batch_sources bs on bs.lot_id = l.id
  join public.processing_batches b on b.id = bs.batch_id
  left join public.packages pk on pk.batch_id = b.id
  where p.harvest_id = p_harvest_id
  group by p.code, l.code, b.id, b.code
  order by p.code, l.code, b.code;
$$;

-- Public traceability (anonymous). Returns ONLY public-safe fields.
-- No phone numbers, addresses, exact GPS, prices, IDs documents or buyer data.
create or replace function public.get_public_trace(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  pk public.packages;
  run public.packaging_runs;
  b public.processing_batches;
  plant public.organizations;
  cfg jsonb;
  origins jsonb;
  timeline jsonb;
  all_verified boolean;
begin
  if p_token is null or length(p_token) < 16 then
    return jsonb_build_object('found', false);
  end if;

  select * into pk from public.packages where public_token = p_token;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if pk.status = 'deactivated' then
    return jsonb_build_object('found', true, 'active', false, 'package_code', pk.code,
                              'message', 'This QR code has been deactivated by the producer.');
  end if;

  select * into run from public.packaging_runs where id = pk.run_id;
  select * into b from public.processing_batches where id = pk.batch_id;
  select * into plant from public.organizations where id = b.plant_org_id;
  select value into cfg from public.platform_settings where key = 'public_trace';
  cfg := coalesce(cfg, '{}'::jsonb);

  -- one entry per distinct harvest feeding this batch
  select coalesce(jsonb_agg(o order by o ->> 'harvest_date'), '[]'::jsonb),
         coalesce(bool_and((o ->> 'harvest_verified')::boolean
                       and (o ->> 'culture_verified')::boolean
                       and (o ->> 'pond_verified')::boolean
                       and (o ->> 'farmer_verified')::boolean), false)
    into origins, all_verified
  from (
    select distinct on (h.id) jsonb_build_object(
      'harvest_code', h.code,
      'harvest_date', h.harvest_date,
      'species', h.species,
      'size_grade', h.size_grade,
      'count_per_kg', h.count_per_kg,
      'harvest_method', h.harvest_method,
      'harvest_verified', h.verification_status = 'approved',
      'culture_code', c.code,
      'culture_type', c.culture_type,
      'stocking_date', c.stocking_date,
      'culture_days', h.harvest_date - c.stocking_date,
      'seed_supplier', c.seed_supplier,
      'culture_verified', c.verification_status = 'approved',
      'inspection_count', (select count(*) from public.culture_events e where e.culture_id = c.id and e.is_inspection),
      'stages_recorded', (select coalesce(jsonb_agg(distinct e.stage), '[]'::jsonb) from public.culture_events e where e.culture_id = c.id),
      'pond_code', case when coalesce((cfg ->> 'show_pond_code')::boolean, true) then pd.code end,
      'pond_type', pd.pond_type,
      'water_type', pd.water_type,
      'pond_verified', pd.verification_status = 'approved',
      'village', case when coalesce((cfg ->> 'show_village')::boolean, false) then fm.village end,
      'mandal', case when coalesce((cfg ->> 'show_mandal')::boolean, true) then fm.mandal end,
      'district', fm.district,
      'state', fm.state,
      'farmer_name', case when coalesce((cfg ->> 'show_farmer_first_name')::boolean, false)
                          then split_part(f.full_name, ' ', 1) end,
      'farmer_verified', f.verification_status = 'approved'
    ) as o
    from public.batch_sources bs
    join public.incoming_lot_sources ls on ls.lot_id = bs.lot_id
    join public.procurements p on p.id = ls.procurement_id
    join public.harvests h on h.id = p.harvest_id
    join public.cultures c on c.id = h.culture_id
    join public.ponds pd on pd.id = h.pond_id
    join public.farms fm on fm.id = pd.farm_id
    join public.farmers f on f.id = h.farmer_id
    where bs.batch_id = b.id
    order by h.id
  ) x(o);

  select coalesce(jsonb_agg(t order by t ->> 'date', (t ->> 'seq')::int), '[]'::jsonb) into timeline
  from (
    select jsonb_build_object('seq', 1, 'date', min(c.stocking_date), 'label', 'Pond stocked',
                              'detail', 'Cultivation started') as t
      from public.batch_sources bs
      join public.incoming_lot_sources ls on ls.lot_id = bs.lot_id
      join public.procurements p on p.id = ls.procurement_id
      join public.cultures c on c.id = p.culture_id
     where bs.batch_id = b.id
    union all
    select jsonb_build_object('seq', 2, 'date', max(h.harvest_date), 'label', 'Harvested',
                              'detail', count(distinct h.id) || ' harvest record(s)')
      from public.batch_sources bs
      join public.incoming_lot_sources ls on ls.lot_id = bs.lot_id
      join public.procurements p on p.id = ls.procurement_id
      join public.harvests h on h.id = p.harvest_id
     where bs.batch_id = b.id
    union all
    select jsonb_build_object('seq', 3, 'date', max(l.received_date), 'label', 'Received at processing plant',
                              'detail', 'Quality inspected on arrival')
      from public.batch_sources bs join public.incoming_lots l on l.id = bs.lot_id
     where bs.batch_id = b.id
    union all
    select jsonb_build_object('seq', 4, 'date', b.processing_date, 'label', 'Processed',
                              'detail', initcap(replace(b.product_form, '_', ' ')))
    union all
    select jsonb_build_object('seq', 5, 'date', run.packaging_date, 'label', 'Packed',
                              'detail', run.product_name)
  ) z(t)
  where t ->> 'date' is not null;

  return jsonb_build_object(
    'found', true,
    'active', true,
    'package_code', pk.code,
    'product', jsonb_build_object(
      'name', run.product_name,
      'type', run.product_type,
      'net_weight_kg', run.net_weight_kg,
      'packaging_date', run.packaging_date,
      'expiry_date', run.expiry_date,
      'storage_conditions', run.storage_conditions,
      'image_path', run.public_image_path
    ),
    'batch', jsonb_build_object(
      'code', b.code,
      'species', b.species,
      'product_form', b.product_form,
      'grading', b.grading,
      'processing_method', b.processing_method,
      'processing_date', b.processing_date
    ),
    'plant', jsonb_build_object('name', plant.name, 'district', plant.district, 'state', plant.state),
    'origins', origins,
    'all_records_verified', all_verified and jsonb_array_length(origins) > 0,
    'timeline', timeline
  );
end $$;

-- Record a public scan (anonymous allowed). Rate-limited per package.
create or replace function public.record_qr_scan(p_token text, p_user_agent text default null, p_source text default 'web')
returns void
language plpgsql security definer
set search_path = public
as $$
declare pid uuid;
begin
  select id into pid from public.packages where public_token = p_token;
  if pid is null then
    return;
  end if;
  if (select count(*) from public.qr_scans where package_id = pid and scanned_at > now() - interval '1 minute') >= 30 then
    return;
  end if;
  insert into public.qr_scans (package_id, user_agent, source)
  values (pid, left(p_user_agent, 300), left(p_source, 20));
end $$;
