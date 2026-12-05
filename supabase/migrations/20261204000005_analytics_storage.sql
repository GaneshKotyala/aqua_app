-- =====================================================================
-- AQUA ORIGIN — Dashboards / analytics and storage buckets.
-- Analytics functions run as INVOKER so every number is automatically
-- scoped by the caller's Row Level Security.
-- =====================================================================

create or replace function public.dashboard_summary()
returns jsonb
language sql stable
set search_path = public
as $$
  select jsonb_build_object(
    'role', public.auth_role(),
    'organizations', (select count(*) from public.organizations),
    'farmers', (select count(*) from public.farmers),
    'farmers_pending', (select count(*) from public.farmers where verification_status in ('pending', 'correction_requested')),
    'field_officers', (select count(*) from public.profile_directory where role = 'field_officer' and status = 'approved'),
    'ponds', (select count(*) from public.ponds),
    'ponds_active', (select count(*) from public.ponds p where exists (
        select 1 from public.cultures c where c.pond_id = p.id and c.status in ('active', 'harvesting'))),
    'ponds_owned', (select count(*) from public.ponds where ownership_type = 'owned'),
    'ponds_leased', (select count(*) from public.ponds where ownership_type = 'leased'),
    'cultures_active', (select count(*) from public.cultures where status in ('planned', 'active', 'harvesting')),
    'cultures_completed', (select count(*) from public.cultures where status = 'completed'),
    'upcoming_harvests', (select count(*) from public.cultures
                           where status in ('active', 'harvesting')
                             and expected_harvest_date between current_date and current_date + 14),
    'harvest_kg', (select coalesce(sum(quantity_kg), 0) from public.harvests),
    'procured_kg', (select coalesce(sum(quantity_kg), 0) from public.procurements where payment_status <> 'cancelled'),
    'procured_value', (select coalesce(sum(total_amount), 0) from public.procurements where payment_status <> 'cancelled'),
    'amount_paid', (select coalesce(sum(amount_paid), 0) from public.procurements where payment_status <> 'cancelled'),
    'payments_pending', (select coalesce(sum(total_amount - amount_paid), 0) from public.procurements
                          where payment_status in ('pending', 'partially_paid')),
    'processing_plants', (select count(*) from public.organizations where org_type = 'processing_plant' and status = 'approved'),
    'incoming_lots', (select count(*) from public.incoming_lots),
    'lots_unprocessed', (select count(*) from public.lot_balances where remaining_kg > 0),
    'batches', (select count(*) from public.processing_batches),
    'batches_in_progress', (select count(*) from public.processing_batches where status = 'in_progress'),
    'processed_kg', (select coalesce(sum(processed_weight_kg), 0) from public.processing_batches),
    'plant_rejected_kg', (select coalesce(sum(rejected_kg), 0) from public.incoming_lots)
                        + (select coalesce(sum(rejected_kg + wastage_kg), 0) from public.processing_batches),
    'packages', (select count(*) from public.packages),
    'qr_scans', (select count(*) from public.qr_scans),
    'pending_verifications',
      (select count(*) from public.farmers where verification_status = 'pending')
    + (select count(*) from public.farms where verification_status = 'pending')
    + (select count(*) from public.ponds where verification_status = 'pending')
    + (select count(*) from public.cultures where verification_status = 'pending')
    + (select count(*) from public.harvests where verification_status = 'pending'),
    'pending_accounts', (select count(*) from public.profiles where status = 'pending' and id <> auth.uid())
  );
$$;

-- Monthly time series (last N months) for registrations, harvest, procurement, processing
create or replace function public.dashboard_monthly(p_months integer default 12)
returns table (month date, farmers bigint, ponds bigint, harvest_kg numeric, procured_kg numeric,
               procured_value numeric, processed_kg numeric, packages bigint)
language sql stable
set search_path = public
as $$
  with months as (
    select generate_series(date_trunc('month', current_date) - make_interval(months => p_months - 1),
                           date_trunc('month', current_date), interval '1 month')::date as m
  )
  select m,
    (select count(*) from public.farmers f where date_trunc('month', f.created_at)::date = m),
    (select count(*) from public.ponds p where date_trunc('month', p.created_at)::date = m),
    (select coalesce(sum(h.quantity_kg), 0) from public.harvests h where date_trunc('month', h.harvest_date)::date = m),
    (select coalesce(sum(p.quantity_kg), 0) from public.procurements p
      where p.payment_status <> 'cancelled' and date_trunc('month', p.procurement_date)::date = m),
    (select coalesce(sum(p.total_amount), 0) from public.procurements p
      where p.payment_status <> 'cancelled' and date_trunc('month', p.procurement_date)::date = m),
    (select coalesce(sum(b.processed_weight_kg), 0) from public.processing_batches b
      where date_trunc('month', b.processing_date)::date = m),
    (select count(*) from public.packages k where date_trunc('month', k.created_at)::date = m)
  from months
  order by m;
$$;

create or replace function public.dashboard_species()
returns table (species text, cultures bigint, harvest_kg numeric)
language sql stable
set search_path = public
as $$
  select c.species, count(distinct c.id), coalesce(sum(h.quantity_kg), 0)
  from public.cultures c
  left join public.harvests h on h.culture_id = c.id
  group by c.species
  order by 3 desc, 2 desc;
$$;

create or replace function public.dashboard_districts()
returns table (district text, farmers bigint, ponds bigint, active_cultures bigint, harvest_kg numeric)
language sql stable
set search_path = public
as $$
  select f.district,
         count(distinct f.id),
         count(distinct p.id),
         count(distinct c.id) filter (where c.status in ('active', 'harvesting')),
         coalesce((select sum(h.quantity_kg) from public.harvests h join public.farmers f2 on f2.id = h.farmer_id
                    where f2.district = f.district), 0)
  from public.farmers f
  left join public.ponds p on p.farmer_id = f.id
  left join public.cultures c on c.farmer_id = f.id
  group by f.district
  order by 2 desc;
$$;

create or replace function public.dashboard_organizations()
returns table (organization_id uuid, name text, org_type public.org_type, procured_kg numeric,
               procured_value numeric, processed_kg numeric, packages bigint)
language sql stable
set search_path = public
as $$
  select o.id, o.name, o.org_type,
    (select coalesce(sum(p.quantity_kg), 0) from public.procurements p where p.buyer_org_id = o.id and p.payment_status <> 'cancelled'),
    (select coalesce(sum(p.total_amount), 0) from public.procurements p where p.buyer_org_id = o.id and p.payment_status <> 'cancelled'),
    (select coalesce(sum(b.processed_weight_kg), 0) from public.processing_batches b where b.plant_org_id = o.id),
    (select count(*) from public.packages k join public.processing_batches b on b.id = k.batch_id where b.plant_org_id = o.id)
  from public.organizations o
  where o.org_type <> 'platform'
  order by 4 desc, 6 desc;
$$;

-- Buyer-facing: verified harvests with stock remaining (no farmer contact data)
create or replace function public.available_harvests()
returns table (harvest_id uuid, harvest_code text, harvest_date date, species text, size_grade text,
               count_per_kg integer, quality_grade text, available_kg numeric,
               farmer_code text, farmer_name text, district text, mandal text, pond_code text, culture_code text)
language sql stable
set search_path = public
as $$
  select h.id, h.code, h.harvest_date, h.species, h.size_grade, h.count_per_kg, h.quality_grade, hb.available_kg,
         f.code, f.full_name, f.district, f.mandal, p.code, c.code
  from public.harvests h
  join public.harvest_balances hb on hb.harvest_id = h.id
  join public.farmers f on f.id = h.farmer_id
  join public.ponds p on p.id = h.pond_id
  join public.cultures c on c.id = h.culture_id
  where h.verification_status = 'approved' and p.verification_status = 'approved' and hb.available_kg > 0
  order by h.harvest_date desc;
$$;

-- Verification queue across entity types
create or replace function public.verification_queue()
returns table (entity_type public.verifiable_entity, entity_id uuid, code text, title text, subtitle text,
               district text, status public.verification_status, submitted_at timestamptz, created_by uuid)
language sql stable
set search_path = public
as $$
  select 'farmer'::public.verifiable_entity, f.id, f.code, f.full_name, coalesce(f.village, '') || ', ' || coalesce(f.mandal, ''),
         f.district, f.verification_status, f.updated_at, f.created_by
    from public.farmers f where f.verification_status in ('pending', 'correction_requested')
  union all
  select 'farm', fm.id, fm.code, fm.name, f.full_name, fm.district, fm.verification_status, fm.updated_at, fm.created_by
    from public.farms fm join public.farmers f on f.id = fm.farmer_id
   where fm.verification_status in ('pending', 'correction_requested')
  union all
  select 'pond', p.id, p.code, p.name, f.full_name || ' · ' || p.area_acres || ' ac', f.district, p.verification_status, p.updated_at, p.created_by
    from public.ponds p join public.farmers f on f.id = p.farmer_id
   where p.verification_status in ('pending', 'correction_requested')
  union all
  select 'culture', c.id, c.code, initcap(replace(c.species, '_', ' ')), f.full_name || ' · stocked ' || c.stocking_date,
         f.district, c.verification_status, c.updated_at, c.created_by
    from public.cultures c join public.farmers f on f.id = c.farmer_id
   where c.verification_status in ('pending', 'correction_requested')
  union all
  select 'harvest', h.id, h.code, h.quantity_kg || ' kg ' || initcap(replace(h.species, '_', ' ')), f.full_name || ' · ' || h.harvest_date,
         f.district, h.verification_status, h.updated_at, h.created_by
    from public.harvests h join public.farmers f on f.id = h.farmer_id
   where h.verification_status in ('pending', 'correction_requested')
  order by 8;
$$;

-- Lock down function execution again (functions are created with PUBLIC execute by default)
revoke execute on all functions in schema public from public;
revoke execute on all functions in schema public from anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.get_public_trace(text) to anon;
grant execute on function public.record_qr_scan(text, text, text) to anon;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------
-- Storage buckets
--  evidence      : private photos/documents (farm, pond, culture, harvest, procurement)
--  sensitive     : private identity / MPEDA documents (view_sensitive only)
--  public-media  : product images shown on public QR pages
-- Object path convention: <entity_type>/<entity_id>/<filename>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('evidence', 'evidence', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('sensitive', 'sensitive', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf']),
  ('public-media', 'public-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy evidence_read on storage.objects for select to authenticated
  using (bucket_id = 'evidence'
         and public.can_read_entity((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid));
create policy evidence_write on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and public.is_approved()
              and public.can_read_entity((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid));

create policy sensitive_read on storage.objects for select to authenticated
  using (bucket_id = 'sensitive' and public.has_permission('view_sensitive'));
create policy sensitive_write on storage.objects for insert to authenticated
  with check (bucket_id = 'sensitive'
              and (public.has_permission('view_sensitive')
                   or public.can_edit_farmer(((storage.foldername(name))[2])::uuid)));

create policy public_media_write on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and public.auth_role() in ('plant_manager', 'admin', 'super_admin'));
