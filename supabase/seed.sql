-- =====================================================================
-- AQUA ORIGIN — Local development seed data (DEMO ONLY)
-- All people, organizations and numbers below are fictional.
-- Demo password for every account: AquaOrigin#2026
-- Never run this file against a production database.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------
insert into public.organizations (id, name, org_type, status, contact_name, contact_email, district, state) values
  ('00000000-0000-4000-a000-000000000001', 'Aqua Origin Platform', 'platform', 'approved', 'Platform Ops', 'ops@aquaorigin.test', 'Krishna', 'Andhra Pradesh'),
  ('00000000-0000-4000-a000-000000000002', 'Coastal Blue Exports (Demo)', 'exporter', 'approved', 'Procurement Desk', 'buy@coastalblue.test', 'West Godavari', 'Andhra Pradesh'),
  ('00000000-0000-4000-a000-000000000003', 'Godavari Delta Seafood Processing (Demo)', 'processing_plant', 'approved', 'Plant Office', 'plant@godavaridelta.test', 'East Godavari', 'Andhra Pradesh'),
  ('00000000-0000-4000-a000-000000000004', 'Krishna Field Services (Demo)', 'field_agency', 'approved', 'Field Desk', 'field@krishnafield.test', 'Krishna', 'Andhra Pradesh'),
  ('00000000-0000-4000-a000-000000000005', 'Nellore Marine Foods (Demo)', 'buyer', 'pending', 'Purchase Team', 'hello@nelloremarine.test', 'Nellore', 'Andhra Pradesh');

-- ---------------------------------------------------------------------
-- Auth users (profiles are created by the on_auth_user_created trigger)
-- ---------------------------------------------------------------------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('10000000-0000-4000-a000-000000000001'::uuid, 'superadmin@aquaorigin.test',  'Sravani Rao',      'super_admin',       '00000000-0000-4000-a000-000000000001'),
      ('10000000-0000-4000-a000-000000000002'::uuid, 'admin@aquaorigin.test',       'Kiran Varma',      'admin',             '00000000-0000-4000-a000-000000000001'),
      ('10000000-0000-4000-a000-000000000003'::uuid, 'officer@aquaorigin.test',     'Ravi Teja',        'field_officer',     '00000000-0000-4000-a000-000000000004'),
      ('10000000-0000-4000-a000-000000000004'::uuid, 'verifier@aquaorigin.test',    'Lakshmi Prasanna', 'verifier',          '00000000-0000-4000-a000-000000000001'),
      ('10000000-0000-4000-a000-000000000005'::uuid, 'farmer@aquaorigin.test',      'Venkata Ramana',   'farmer',            null),
      ('10000000-0000-4000-a000-000000000006'::uuid, 'buyer@aquaorigin.test',       'Anil Kumar',       'buyer',             '00000000-0000-4000-a000-000000000002'),
      ('10000000-0000-4000-a000-000000000007'::uuid, 'procurement@aquaorigin.test', 'Suresh Babu',      'procurement_staff', '00000000-0000-4000-a000-000000000002'),
      ('10000000-0000-4000-a000-000000000008'::uuid, 'plant@aquaorigin.test',       'Padmaja Devi',     'plant_manager',     '00000000-0000-4000-a000-000000000003')
    ) as t(id, email, full_name, role, org)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      crypt('AquaOrigin#2026', gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                         'role', u.role, 'status', 'approved', 'organization_id', coalesce(u.org, '')),
      jsonb_build_object('full_name', u.full_name, 'phone', case when u.role = 'farmer' then '+91 98480 11111' end),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
            jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
  end loop;
end $$;

-- A pending self-registered field officer, for the approval workflow demo
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-a000-000000000009', 'authenticated', 'authenticated',
        'newofficer@aquaorigin.test', crypt('AquaOrigin#2026', gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', '{"full_name":"Harsha Vardhan","requested_role":"field_officer","district":"Nellore"}',
        now(), now(), '', '', '', '');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), '10000000-0000-4000-a000-000000000009', '10000000-0000-4000-a000-000000000009',
        '{"sub":"10000000-0000-4000-a000-000000000009","email":"newofficer@aquaorigin.test","email_verified":true}',
        'email', now(), now(), now());

-- Admin scoped to the demo organizations
insert into public.admin_org_assignments (admin_id, organization_id) values
  ('10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000002'),
  ('10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003'),
  ('10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000004');

-- ---------------------------------------------------------------------
-- Farmers, farms, ponds
-- ---------------------------------------------------------------------
insert into public.farmers (id, profile_id, full_name, mobile, email, address, village, mandal, district, state, pincode,
                            verification_status, identity_verification_status, assigned_field_officer_id, created_by, created_at) values
  ('20000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000005', 'Venkata Ramana', '+91 98480 11111',
   'farmer@aquaorigin.test', 'Door 4-112, Canal Road', 'Juvvalapalem', 'Kalla', 'West Godavari', 'Andhra Pradesh', '534237',
   'approved', 'approved', '10000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000003', now() - interval '200 days'),
  ('20000000-0000-4000-a000-000000000002', null, 'Satyanarayana Murthy', '+91 98480 22222', null,
   'Main Street', 'Kolletikota', 'Kaikaluru', 'Krishna', 'Andhra Pradesh', '521333',
   'approved', 'approved', '10000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000003', now() - interval '170 days'),
  ('20000000-0000-4000-a000-000000000003', null, 'Durga Bhavani', '+91 98480 33333', null,
   'Near Panchayat Office', 'Iskapalli', 'Allur', 'Nellore', 'Andhra Pradesh', '524315',
   'pending', 'pending', '10000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000003', now() - interval '3 days');

insert into public.farmer_sensitive (farmer_id, mpeda_enrolment_no, id_document_type, notes) values
  ('20000000-0000-4000-a000-000000000001', 'DEMO-MPEDA-WG-000123', 'aadhaar_masked', 'Demo record'),
  ('20000000-0000-4000-a000-000000000002', 'DEMO-MPEDA-KR-000456', 'aadhaar_masked', 'Demo record');

insert into public.farms (id, farmer_id, name, location_text, village, mandal, district, latitude, longitude,
                          total_area_acres, ownership_info, verification_status, created_by) values
  ('30000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001', 'Ramana Aqua Farm', 'Canal road, 2 km from village',
   'Juvvalapalem', 'Kalla', 'West Godavari', 16.531200, 81.412300, 12.5, 'Owned + one leased pond', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('30000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000002', 'Kolleru Shrimp Ponds', 'Kolleru lake belt',
   'Kolletikota', 'Kaikaluru', 'Krishna', 16.552100, 81.205400, 8.0, 'Owned', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('30000000-0000-4000-a000-000000000003', '20000000-0000-4000-a000-000000000003', 'Bhavani Coastal Farm', 'Coastal belt',
   'Iskapalli', 'Allur', 'Nellore', 14.682300, 80.087600, 4.0, 'Leased', 'pending', '10000000-0000-4000-a000-000000000003');

insert into public.ponds (id, farm_id, farmer_id, name, latitude, longitude, area_acres, depth_m, pond_type, water_source,
                          water_type, ownership_type, verification_status, created_by) values
  ('40000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
   'Pond 1', 16.531500, 81.412900, 3.0, 1.6, 'earthen_lined', 'Canal + borewell', 'brackish', 'owned', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('40000000-0000-4000-a000-000000000002', '30000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
   'Pond 2', 16.532100, 81.413600, 2.5, 1.5, 'earthen', 'Canal', 'brackish', 'leased', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('40000000-0000-4000-a000-000000000003', '30000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000002',
   'North Pond', 16.552400, 81.205900, 4.0, 1.8, 'earthen_lined', 'Borewell', 'brackish', 'owned', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('40000000-0000-4000-a000-000000000004', '30000000-0000-4000-a000-000000000003', '20000000-0000-4000-a000-000000000003',
   'Pond A', 14.682700, 80.088100, 2.0, 1.4, 'earthen', 'Creek', 'saline', 'leased', 'pending', '10000000-0000-4000-a000-000000000003');

-- Lease history for the leased pond (initial tenure was opened automatically)
update public.pond_tenures set lessor_name = 'K. Appa Rao (Demo)', lease_start = current_date - 400, lease_end = current_date + 700
 where pond_id = '40000000-0000-4000-a000-000000000002';
update public.pond_tenures set lessor_name = 'Gram Panchayat lease (Demo)', lease_start = current_date - 30, lease_end = current_date + 335
 where pond_id = '40000000-0000-4000-a000-000000000004';

-- ---------------------------------------------------------------------
-- Cultures + lifecycle events
-- ---------------------------------------------------------------------
insert into public.cultures (id, pond_id, farmer_id, species, culture_type, seed_supplier, seed_hatchery_code, seed_quantity,
                             stocking_date, stocking_density_per_m2, expected_harvest_date, status, field_officer_id,
                             verification_status, created_by) values
  ('50000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
   'vannamei', 'semi_intensive', 'Demo SPF Hatchery, Vizag', 'DEMO-HAT-01', 360000, current_date - 150, 30,
   current_date - 30, 'active', '10000000-0000-4000-a000-000000000003', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('50000000-0000-4000-a000-000000000002', '40000000-0000-4000-a000-000000000003', '20000000-0000-4000-a000-000000000002',
   'vannamei', 'intensive', 'Demo SPF Hatchery, Vizag', 'DEMO-HAT-01', 520000, current_date - 140, 40,
   current_date - 25, 'active', '10000000-0000-4000-a000-000000000003', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('50000000-0000-4000-a000-000000000003', '40000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000001',
   'black_tiger', 'extensive', 'Demo Coastal Hatchery, Nellore', 'DEMO-HAT-07', 90000, current_date - 60, 8,
   current_date + 60, 'active', '10000000-0000-4000-a000-000000000003', 'pending', '10000000-0000-4000-a000-000000000003');

insert into public.culture_events (culture_id, stage, event_type, event_date, data, remarks, is_inspection, recorded_by)
select c.id, e.stage::public.culture_stage, e.event_type, c.stocking_date + e.day_offset, e.data::jsonb, e.remarks, e.insp,
       '10000000-0000-4000-a000-000000000003'
from public.cultures c
cross join (values
  ('initial', 'pond_preparation',  -12, '{"method":"drying + liming","lime_kg":400}', 'Pond dried 10 days, limed', false),
  ('initial', 'water_preparation', -5,  '{"salinity_ppt":15,"ph":7.9}', 'Water filled and fertilized', false),
  ('initial', 'seed_stocking',      0,  '{"pl_stage":"PL-12","pcr_tested":true}', 'Seed PCR-negative certificate verified', true),
  ('mid',     'water_quality',      35, '{"ph":8.0,"do_mg_l":5.2,"salinity_ppt":14,"ammonia_mg_l":0.1}', 'Parameters within range', false),
  ('mid',     'growth_sampling',    45, '{"abw_g":9.5,"survival_pct":88}', 'Uniform growth', false),
  ('mid',     'feed',               50, '{"brand":"Demo Feed","cumulative_kg":3200,"fcr":1.3}', null, false),
  ('mid',     'mortality',          60, '{"estimated_count":1500,"cause":"none observed"}', 'Normal', false),
  ('mid',     'inspection',         70, '{"health":"good","antibiotics_used":false}', 'Field officer mid-cycle inspection', true),
  ('final',   'final_inspection',  110, '{"abw_g":24,"health":"good","antibiotics_used":false}', 'Ready for harvest', true),
  ('final',   'harvest_readiness', 115, '{"estimated_harvest_kg":4500}', 'Harvest scheduled', false)
) as e(stage, event_type, day_offset, data, remarks, insp)
where c.id in ('50000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000002');

insert into public.culture_events (culture_id, stage, event_type, event_date, data, remarks, is_inspection, recorded_by) values
  ('50000000-0000-4000-a000-000000000003', 'initial', 'seed_stocking', current_date - 60, '{"pl_stage":"PL-15"}', 'Stocked', true,
   '10000000-0000-4000-a000-000000000003'),
  ('50000000-0000-4000-a000-000000000003', 'mid', 'water_quality', current_date - 20, '{"ph":7.8,"salinity_ppt":18}', null, false,
   '10000000-0000-4000-a000-000000000003');

-- ---------------------------------------------------------------------
-- Harvests (verified)
-- ---------------------------------------------------------------------
insert into public.harvests (id, culture_id, harvest_date, species, quantity_kg, rejected_kg, count_per_kg, size_grade,
                             quality_grade, harvest_method, is_partial, field_officer_id, verification_status, created_by) values
  ('60000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000001', current_date - 28, 'vannamei', 4200, 50, 40,
   '40 count', 'A', 'Drag net, ice-killed', false, '10000000-0000-4000-a000-000000000003', 'approved', '10000000-0000-4000-a000-000000000003'),
  ('60000000-0000-4000-a000-000000000002', '50000000-0000-4000-a000-000000000002', current_date - 22, 'vannamei', 3100, 0, 50,
   '50 count', 'A', 'Drag net, ice-killed', true, '10000000-0000-4000-a000-000000000003', 'approved', '10000000-0000-4000-a000-000000000003');

-- Verification history for the approved records
insert into public.verifications (entity_type, entity_id, revision, status, remarks, gps_checked, verifier_id, verified_at)
select t.e::public.verifiable_entity, t.id, 1, 'approved', 'Field visit completed; documents checked', true,
       '10000000-0000-4000-a000-000000000004', now() - interval '20 days'
from (values
  ('farmer',  '20000000-0000-4000-a000-000000000001'::uuid), ('farmer', '20000000-0000-4000-a000-000000000002'),
  ('farm',    '30000000-0000-4000-a000-000000000001'), ('farm', '30000000-0000-4000-a000-000000000002'),
  ('pond',    '40000000-0000-4000-a000-000000000001'), ('pond', '40000000-0000-4000-a000-000000000002'),
  ('pond',    '40000000-0000-4000-a000-000000000003'),
  ('culture', '50000000-0000-4000-a000-000000000001'), ('culture', '50000000-0000-4000-a000-000000000002'),
  ('harvest', '60000000-0000-4000-a000-000000000001'), ('harvest', '60000000-0000-4000-a000-000000000002')
) as t(e, id);

-- ---------------------------------------------------------------------
-- Procurement -> lot -> batches (one split, one merge) -> packages
-- ---------------------------------------------------------------------
insert into public.procurements (id, buyer_org_id, destination_plant_org_id, harvest_id, culture_id, pond_id, farmer_id, species,
                                 product_grade, count_per_kg, quantity_kg, price_per_kg, amount_paid, payment_reference,
                                 vehicle_number, driver_name, pickup_location, procurement_date, lot_reference, created_by) values
  ('70000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003',
   '60000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000001',
   '20000000-0000-4000-a000-000000000001', 'vannamei', 'A', 40, 3000, 385, 1155000, 'DEMO-UTR-0001',
   'AP 37 TB 4521', 'Demo Driver', 'Juvvalapalem farm gate', current_date - 28, 'CB-L-101', '10000000-0000-4000-a000-000000000007'),
  ('70000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003',
   '60000000-0000-4000-a000-000000000002', '50000000-0000-4000-a000-000000000002', '40000000-0000-4000-a000-000000000003',
   '20000000-0000-4000-a000-000000000002', 'vannamei', 'A', 50, 2000, 340, 300000, 'DEMO-UTR-0002',
   'AP 16 TC 9812', 'Demo Driver', 'Kolletikota farm gate', current_date - 22, 'CB-L-102', '10000000-0000-4000-a000-000000000007');

do $$
declare
  lot1 uuid;
  lot2 uuid;
  b1 uuid;
  b2 uuid;
  r1 uuid;
begin
  lot1 := public.create_incoming_lot('00000000-0000-4000-a000-000000000003', current_date - 27, 2980, 30,
            '[{"procurement_id":"70000000-0000-4000-a000-000000000001","quantity_kg":3000}]',
            '{"temperature_c":2.5,"freshness":"good","antibiotic_screen":"negative","sulphite":"absent"}', 'Accepted; minor soft-shell rejection');
  lot2 := public.create_incoming_lot('00000000-0000-4000-a000-000000000003', current_date - 21, 2000, 0,
            '[{"procurement_id":"70000000-0000-4000-a000-000000000002","quantity_kg":2000}]',
            '{"temperature_c":3.0,"freshness":"good","antibiotic_screen":"negative","sulphite":"absent"}', 'Accepted');

  -- Batch 1: part of lot 1 only (split)
  b1 := public.create_processing_batch('00000000-0000-4000-a000-000000000003',
          jsonb_build_array(jsonb_build_object('lot_id', lot1, 'quantity_kg', 1500)),
          'Peeling + deveining, IQF', 'pd_iqf', '31/40', current_date - 26, 'Line 2 crew (Demo)',
          '[{"step":"washing"},{"step":"peeling"},{"step":"deveining"},{"step":"glazing"},{"step":"IQF freezing"}]');
  perform public.complete_processing_batch(b1, 1020, 20, 460);

  -- Batch 2: rest of lot 1 merged with lot 2 (merge)
  b2 := public.create_processing_batch('00000000-0000-4000-a000-000000000003',
          jsonb_build_array(jsonb_build_object('lot_id', lot1, 'quantity_kg', 1450),
                            jsonb_build_object('lot_id', lot2, 'quantity_kg', 2000)),
          'Head-on block frozen', 'head_on_frozen', '41/50', current_date - 20, 'Line 1 crew (Demo)',
          '[{"step":"washing"},{"step":"grading"},{"step":"block freezing"}]');
  perform public.complete_processing_batch(b2, 3300, 50, 100);

  -- Packages for batch 1, the first one with a fixed demo token
  insert into public.packaging_runs (id, batch_id, product_name, product_type, net_weight_kg, package_count, packaging_date,
                                     expiry_date, storage_conditions)
  values ('80000000-0000-4000-a000-000000000001', b1, 'Vannamei Shrimp — Peeled & Deveined, IQF (31/40)', 'frozen_pd',
          1.0, 24, current_date - 25, current_date + 700, 'Store at -18 °C or below. Do not refreeze once thawed.')
  returning id into r1;
  with created as (
    insert into public.packages (run_id, batch_id, public_token)
    select r1, b1, case when g = 1 then 'DEMO-TRACE-VANNAMEI-0001' else public.make_public_token() end
      from generate_series(1, 24) g
    returning id
  )
  insert into public.qr_events (package_id, event, actor_id)
  select id, 'generated', '10000000-0000-4000-a000-000000000008' from created;

  -- Packages for batch 2 via the normal function
  perform public.create_packaging_run(b2, 'Vannamei Shrimp — Head-On, Block Frozen (41/50)', 'frozen_head_on',
                                      2.0, 40, current_date - 19, current_date + 540, 'Store at -18 °C or below.');
end $$;

insert into public.qr_scans (package_id, scanned_at, source)
select id, now() - (g || ' hours')::interval, 'web'
from public.packages, generate_series(1, 3) g
where public_token = 'DEMO-TRACE-VANNAMEI-0001';
