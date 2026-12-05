-- =====================================================================
-- AQUA ORIGIN — Row Level Security
-- Principle: deny by default; every table has RLS enabled and explicit
-- policies per role. Sensitive data lives in separate tables.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Access helper functions
-- ---------------------------------------------------------------------

-- Can the current user read a farm-side record belonging to this farmer?
create or replace function public.can_read_farmer(p_farmer_id uuid, p_status public.verification_status default null)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select case public.auth_role()
    when 'super_admin' then true
    when 'admin' then public.has_permission('view_all_operations')
    when 'verifier' then true
    when 'field_officer' then
      public.has_permission('view_all_operations') or exists (
        select 1 from public.farmers f
         where f.id = p_farmer_id
           and (f.assigned_field_officer_id = auth.uid() or f.created_by = auth.uid()))
    when 'farmer' then exists (select 1 from public.farmers f where f.id = p_farmer_id and f.profile_id = auth.uid())
    when 'buyer' then coalesce(p_status = 'approved', false)
    when 'procurement_staff' then coalesce(p_status = 'approved', false)
    when 'plant_manager' then coalesce(p_status = 'approved', false)
    else false
  end;
$$;

-- Can the current user create/edit farm-side records for this farmer?
create or replace function public.can_edit_farmer(p_farmer_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select case public.auth_role()
    when 'super_admin' then true
    when 'admin' then public.has_permission('view_all_operations')
    when 'field_officer' then exists (
        select 1 from public.farmers f
         where f.id = p_farmer_id
           and (f.assigned_field_officer_id = auth.uid() or f.created_by = auth.uid()))
    else false
  end;
$$;

create or replace function public.is_supply_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(public.auth_role() in ('buyer', 'procurement_staff'), false);
$$;

-- Buyer org can see downstream records that came from its procurements
create or replace function public.org_owns_lot(p_lot_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.incoming_lot_sources s
      join public.procurements p on p.id = s.procurement_id
     where s.lot_id = p_lot_id and p.buyer_org_id = public.auth_org());
$$;

create or replace function public.can_read_batch(p_batch_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.has_permission('view_all_operations')
      or exists (select 1 from public.processing_batches b
                  where b.id = p_batch_id and b.plant_org_id = public.auth_org()
                    and public.auth_role() = 'plant_manager')
      or (public.is_supply_staff() and exists (
            select 1 from public.batch_sources bs
              join public.incoming_lot_sources s on s.lot_id = bs.lot_id
              join public.procurements p on p.id = s.procurement_id
             where bs.batch_id = p_batch_id and p.buyer_org_id = public.auth_org()));
$$;

create or replace function public.can_manage_plant(p_plant_org_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.has_permission('view_all_operations') and public.is_staff()
      or (public.auth_role() = 'plant_manager' and p_plant_org_id = public.auth_org());
$$;

-- Generic attachment visibility
create or replace function public.can_read_entity(p_type text, p_id uuid)
returns boolean
language plpgsql stable security definer
set search_path = public
as $$
declare
  fid uuid;
  st public.verification_status;
begin
  case p_type
    when 'farmer' then select id, verification_status into fid, st from public.farmers where id = p_id;
    when 'farm' then select farmer_id, verification_status into fid, st from public.farms where id = p_id;
    when 'pond' then select farmer_id, verification_status into fid, st from public.ponds where id = p_id;
    when 'culture' then select farmer_id, verification_status into fid, st from public.cultures where id = p_id;
    when 'harvest' then select farmer_id, verification_status into fid, st from public.harvests where id = p_id;
    when 'culture_event' then
      select c.farmer_id, c.verification_status into fid, st
        from public.culture_events e join public.cultures c on c.id = e.culture_id where e.id = p_id;
    when 'procurement' then
      return exists (select 1 from public.procurements where id = p_id);  -- procurement RLS applies (invoker below)
    when 'lot' then
      return public.has_permission('view_all_operations')
          or exists (select 1 from public.incoming_lots l where l.id = p_id
                      and (l.plant_org_id = public.auth_org() or public.org_owns_lot(l.id)));
    when 'batch' then return public.can_read_batch(p_id);
    when 'packaging_run' then
      return exists (select 1 from public.packaging_runs r where r.id = p_id and public.can_read_batch(r.batch_id));
    else return public.is_staff();
  end case;
  if fid is null then
    return false;
  end if;
  return public.can_read_farmer(fid, st);
end $$;

-- ---------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------
alter table public.organizations             enable row level security;
alter table public.profiles                  enable row level security;
alter table public.admin_org_assignments     enable row level security;
alter table public.permissions               enable row level security;
alter table public.role_permissions          enable row level security;
alter table public.user_permission_overrides enable row level security;
alter table public.platform_settings         enable row level security;
alter table public.audit_log                 enable row level security;
alter table public.farmers                   enable row level security;
alter table public.farmer_sensitive          enable row level security;
alter table public.farms                     enable row level security;
alter table public.ponds                     enable row level security;
alter table public.pond_tenures              enable row level security;
alter table public.cultures                  enable row level security;
alter table public.culture_events            enable row level security;
alter table public.harvests                  enable row level security;
alter table public.verifications             enable row level security;
alter table public.attachments               enable row level security;
alter table public.procurements              enable row level security;
alter table public.incoming_lots             enable row level security;
alter table public.incoming_lot_sources      enable row level security;
alter table public.processing_batches        enable row level security;
alter table public.batch_sources             enable row level security;
alter table public.packaging_runs            enable row level security;
alter table public.packages                  enable row level security;
alter table public.qr_events                 enable row level security;
alter table public.qr_scans                  enable row level security;

-- ---------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------
create policy org_select on public.organizations for select to authenticated
  using (public.is_staff() or (public.is_approved() and status = 'approved') or id = public.auth_org());
create policy org_insert on public.organizations for insert to authenticated
  with check (public.has_permission('manage_organizations') or public.has_permission('manage_users'));
create policy org_update on public.organizations for update to authenticated
  using (public.has_permission('manage_organizations')
         or (public.has_permission('manage_users') and exists (
               select 1 from public.admin_org_assignments a where a.admin_id = auth.uid() and a.organization_id = organizations.id)));

-- Admins without manage_organizations can only create pending orgs and cannot approve them
create or replace function public.guard_org_write()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.has_permission('manage_organizations') then
    if tg_op = 'UPDATE' and new.status = 'approved' and old.status <> 'approved' then
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.created_by := auth.uid();
  elsif new.status is distinct from old.status then
    raise exception 'Only Super Admin can approve or change organization status' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_org_guard before insert or update on public.organizations
  for each row execute function public.guard_org_write();

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or (public.has_permission('manage_users') and role not in ('super_admin'))
    or (public.is_approved() and organization_id is not null and organization_id = public.auth_org())
  );
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_super_admin()
         or (public.has_permission('manage_users') and role not in ('super_admin', 'admin')));

-- Safe directory of names for display (verifier names, officers, etc.)
create view public.profile_directory as
  select id, code, full_name, role, organization_id, status
  from public.profiles;
revoke all on public.profile_directory from anon;
grant select on public.profile_directory to authenticated;

-- Approving a farmer account links it to the farmer record with the same email or mobile
create or replace function public.link_farmer_profile()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.role = 'farmer' and new.status = 'approved' and (old.status is distinct from 'approved') then
    update public.farmers f set profile_id = new.id
     where f.id = (
       select id from public.farmers
        where profile_id is null
          and ((new.email is not null and lower(email) = lower(new.email))
               or (new.phone is not null and regexp_replace(mobile, '\D', '', 'g') = regexp_replace(new.phone, '\D', '', 'g')))
        order by created_at limit 1);
  end if;
  if new.status = 'approved' and (old.status is distinct from 'approved') then
    new.approved_by := coalesce(auth.uid(), new.approved_by);
    new.approved_at := now();
  end if;
  return new;
end $$;
create trigger trg_link_farmer_profile before update of status on public.profiles
  for each row execute function public.link_farmer_profile();

-- ---------------------------------------------------------------------
-- Admin assignments, permissions, settings, audit
-- ---------------------------------------------------------------------
create policy aoa_select on public.admin_org_assignments for select to authenticated
  using (admin_id = auth.uid() or public.is_super_admin());
create policy aoa_write on public.admin_org_assignments for all to authenticated
  using (public.has_permission('manage_admins')) with check (public.has_permission('manage_admins'));

create policy perms_select on public.permissions for select to authenticated using (public.is_approved());
create policy role_perms_select on public.role_permissions for select to authenticated using (public.is_approved());
create policy role_perms_write on public.role_permissions for all to authenticated
  using (public.has_permission('manage_permissions')) with check (public.has_permission('manage_permissions'));
create policy upo_select on public.user_permission_overrides for select to authenticated
  using (user_id = auth.uid() or public.has_permission('manage_permissions'));
create policy upo_write on public.user_permission_overrides for all to authenticated
  using (public.has_permission('manage_permissions')) with check (public.has_permission('manage_permissions'));

create policy settings_select on public.platform_settings for select to authenticated using (public.is_approved());
create policy settings_write on public.platform_settings for update to authenticated
  using (public.has_permission('manage_settings')) with check (public.has_permission('manage_settings'));

create policy audit_select on public.audit_log for select to authenticated
  using (public.has_permission('view_audit_log'));

-- ---------------------------------------------------------------------
-- Farmers & sensitive data
-- ---------------------------------------------------------------------
create policy farmers_select on public.farmers for select to authenticated
  using (
    -- direct column checks first so a freshly inserted row is readable (RETURNING)
    (public.auth_role() = 'field_officer' and (assigned_field_officer_id = auth.uid() or created_by = auth.uid()))
    or public.can_read_farmer(id, verification_status)
  );
create policy farmers_insert on public.farmers for insert to authenticated
  with check (
    (public.auth_role() = 'field_officer' and coalesce(assigned_field_officer_id, auth.uid()) = auth.uid())
    or (public.is_staff() and public.has_permission('view_all_operations'))
  );
create policy farmers_update on public.farmers for update to authenticated
  using (public.can_edit_farmer(id));
create policy farmers_delete on public.farmers for delete to authenticated
  using (public.is_super_admin());

-- Field officers should default themselves as the assigned officer
create or replace function public.farmer_default_officer()
returns trigger language plpgsql as $$
begin
  if new.assigned_field_officer_id is null and public.auth_role() = 'field_officer' then
    new.assigned_field_officer_id := auth.uid();
  end if;
  return new;
end $$;
create trigger trg_farmer_default_officer before insert on public.farmers
  for each row execute function public.farmer_default_officer();

create policy sensitive_select on public.farmer_sensitive for select to authenticated
  using (public.has_permission('view_sensitive'));
create policy sensitive_insert on public.farmer_sensitive for insert to authenticated
  with check (public.has_permission('view_sensitive') or public.can_edit_farmer(farmer_id));
create policy sensitive_update on public.farmer_sensitive for update to authenticated
  using (public.has_permission('view_sensitive'));

-- Lets a field officer know whether sensitive data was captured, without reading it
create or replace function public.farmer_sensitive_present(p_farmer_id uuid)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select case when public.can_read_farmer(p_farmer_id) then
    jsonb_build_object(
      'mpeda_recorded', exists (select 1 from public.farmer_sensitive s where s.farmer_id = p_farmer_id and s.mpeda_enrolment_no is not null),
      'id_document_recorded', exists (select 1 from public.farmer_sensitive s where s.farmer_id = p_farmer_id and s.id_document_path is not null))
  end;
$$;

-- ---------------------------------------------------------------------
-- Farms, ponds, tenures, cultures, events, harvests
-- ---------------------------------------------------------------------
create policy farms_select on public.farms for select to authenticated using (public.can_read_farmer(farmer_id, verification_status));
create policy farms_insert on public.farms for insert to authenticated with check (public.can_edit_farmer(farmer_id));
create policy farms_update on public.farms for update to authenticated using (public.can_edit_farmer(farmer_id));

create policy ponds_select on public.ponds for select to authenticated using (public.can_read_farmer(farmer_id, verification_status));
create policy ponds_insert on public.ponds for insert to authenticated
  with check (public.can_edit_farmer((select f.farmer_id from public.farms f where f.id = farm_id)));
create policy ponds_update on public.ponds for update to authenticated using (public.can_edit_farmer(farmer_id));

create policy tenures_select on public.pond_tenures for select to authenticated
  using (public.can_read_farmer(holder_farmer_id) and public.auth_role() not in ('buyer', 'procurement_staff', 'plant_manager'));
create policy tenures_insert on public.pond_tenures for insert to authenticated
  with check (public.can_edit_farmer(holder_farmer_id));
create policy tenures_update on public.pond_tenures for update to authenticated
  using (public.can_edit_farmer(holder_farmer_id));

create policy cultures_select on public.cultures for select to authenticated using (public.can_read_farmer(farmer_id, verification_status));
create policy cultures_insert on public.cultures for insert to authenticated
  with check (public.can_edit_farmer((select p.farmer_id from public.ponds p where p.id = pond_id)));
create policy cultures_update on public.cultures for update to authenticated using (public.can_edit_farmer(farmer_id));

create policy events_select on public.culture_events for select to authenticated
  using (exists (select 1 from public.cultures c where c.id = culture_id));  -- inherits culture RLS
create policy events_insert on public.culture_events for insert to authenticated
  with check (public.can_edit_farmer((select c.farmer_id from public.cultures c where c.id = culture_id))
              or (public.auth_role() = 'verifier' and is_inspection));

create policy harvests_select on public.harvests for select to authenticated using (public.can_read_farmer(farmer_id, verification_status));
create policy harvests_insert on public.harvests for insert to authenticated
  with check (public.can_edit_farmer((select c.farmer_id from public.cultures c where c.id = culture_id)));
create policy harvests_update on public.harvests for update to authenticated using (public.can_edit_farmer(farmer_id));

-- ---------------------------------------------------------------------
-- Verifications (insert only via verify_record / reopen_verification)
-- ---------------------------------------------------------------------
create policy verifications_select on public.verifications for select to authenticated
  using (public.can_read_entity(entity_type::text, entity_id));

-- ---------------------------------------------------------------------
-- Attachments
-- ---------------------------------------------------------------------
create policy attachments_select on public.attachments for select to authenticated
  using (public.can_read_entity(entity_type, entity_id));
create policy attachments_insert on public.attachments for insert to authenticated
  with check (public.is_approved() and uploaded_by = auth.uid() and public.can_read_entity(entity_type, entity_id));
create policy attachments_delete on public.attachments for delete to authenticated
  using (uploaded_by = auth.uid() or public.is_staff());

-- ---------------------------------------------------------------------
-- Procurements
-- ---------------------------------------------------------------------
create policy procurements_select on public.procurements for select to authenticated
  using (
    public.has_permission('view_all_operations')
    or (public.is_supply_staff() and buyer_org_id = public.auth_org())
    or (public.auth_role() = 'plant_manager' and (
          destination_plant_org_id = public.auth_org()
          or exists (select 1 from public.incoming_lot_sources s join public.incoming_lots l on l.id = s.lot_id
                      where s.procurement_id = procurements.id and l.plant_org_id = public.auth_org())))
    or (public.auth_role() = 'farmer' and exists (select 1 from public.farmers f where f.id = farmer_id and f.profile_id = auth.uid()))
    or (public.auth_role() = 'field_officer' and public.can_edit_farmer(farmer_id))
  );
create policy procurements_insert on public.procurements for insert to authenticated
  with check (
    (public.is_supply_staff() and buyer_org_id = public.auth_org())
    or (public.is_staff() and public.has_permission('view_all_operations'))
  );
create policy procurements_update on public.procurements for update to authenticated
  using (
    (public.is_supply_staff() and buyer_org_id = public.auth_org())
    or (public.is_staff() and public.has_permission('view_all_operations'))
  )
  with check (
    (public.is_supply_staff() and buyer_org_id = public.auth_org())
    or (public.is_staff() and public.has_permission('view_all_operations'))
  );

-- ---------------------------------------------------------------------
-- Incoming lots and lot sources
-- ---------------------------------------------------------------------
create policy lots_select on public.incoming_lots for select to authenticated
  using (public.has_permission('view_all_operations')
         or (public.auth_role() = 'plant_manager' and plant_org_id = public.auth_org())
         or (public.is_supply_staff() and public.org_owns_lot(id)));
create policy lots_insert on public.incoming_lots for insert to authenticated
  with check (public.can_manage_plant(plant_org_id));
create policy lots_update on public.incoming_lots for update to authenticated
  using (public.can_manage_plant(plant_org_id)) with check (public.can_manage_plant(plant_org_id));

create policy lot_sources_select on public.incoming_lot_sources for select to authenticated
  using (exists (select 1 from public.incoming_lots l where l.id = lot_id));
create policy lot_sources_insert on public.incoming_lot_sources for insert to authenticated
  with check (exists (select 1 from public.incoming_lots l where l.id = lot_id and public.can_manage_plant(l.plant_org_id)));

-- ---------------------------------------------------------------------
-- Processing batches, sources, packaging, packages, QR
-- ---------------------------------------------------------------------
create policy batches_select on public.processing_batches for select to authenticated using (public.can_read_batch(id));
create policy batches_insert on public.processing_batches for insert to authenticated with check (public.can_manage_plant(plant_org_id));
create policy batches_update on public.processing_batches for update to authenticated
  using (public.can_manage_plant(plant_org_id)) with check (public.can_manage_plant(plant_org_id));

create policy batch_sources_select on public.batch_sources for select to authenticated using (public.can_read_batch(batch_id));
create policy batch_sources_insert on public.batch_sources for insert to authenticated
  with check (exists (select 1 from public.processing_batches b where b.id = batch_id and public.can_manage_plant(b.plant_org_id)));

create policy runs_select on public.packaging_runs for select to authenticated using (public.can_read_batch(batch_id));
create policy runs_insert on public.packaging_runs for insert to authenticated
  with check (exists (select 1 from public.processing_batches b where b.id = batch_id and public.can_manage_plant(b.plant_org_id)));

create policy packages_select on public.packages for select to authenticated using (public.can_read_batch(batch_id));
create policy packages_insert on public.packages for insert to authenticated
  with check (exists (select 1 from public.processing_batches b where b.id = batch_id and public.can_manage_plant(b.plant_org_id)));

create policy qr_events_select on public.qr_events for select to authenticated
  using (exists (select 1 from public.packages p where p.id = package_id));
create policy qr_events_insert on public.qr_events for insert to authenticated
  with check (exists (select 1 from public.packages p where p.id = package_id));

create policy qr_scans_select on public.qr_scans for select to authenticated
  using (exists (select 1 from public.packages p where p.id = package_id));

-- ---------------------------------------------------------------------
-- Function privileges: nothing callable by anon except the public trace.
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public;
revoke execute on all functions in schema public from anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.get_public_trace(text) to anon;
grant execute on function public.record_qr_scan(text, text, text) to anon;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;

revoke all on all tables in schema public from anon;
