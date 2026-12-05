import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Attachments } from "@/components/attachments";
import { GpsButton } from "@/components/gps-button";
import { DetailList, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { VerificationPanel } from "@/components/verification-panel";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { can, requireUser } from "@/lib/auth";
import { ANDHRA_DISTRICTS, speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/utils";
import { createFarm, createPond, updateFarmer, updateSensitive } from "../actions";
import { FarmerFields } from "../farmer-fields";

export default async function FarmerDetailPage({ params }: PageProps<"/farmers/[id]">) {
  const session = await requireUser(["super_admin", "admin", "field_officer", "verifier"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: f } = await supabase.from("farmers").select("*").eq("id", id).maybeSingle();
  if (!f) notFound();

  const [{ data: farms }, { data: ponds }, { data: cultures }, { data: officer }, { data: canEditRpc }] = await Promise.all([
    supabase.from("farms").select("*").eq("farmer_id", id).order("created_at"),
    supabase.from("ponds").select("*").eq("farmer_id", id).order("created_at"),
    supabase.from("cultures").select("id, code, species, stocking_date, status, verification_status, pond_id").eq("farmer_id", id).order("stocking_date", { ascending: false }),
    f.assigned_field_officer_id ? supabase.from("profile_directory").select("full_name").eq("id", f.assigned_field_officer_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.rpc("can_edit_farmer", { p_farmer_id: id }),
  ]);
  const canEdit = Boolean(canEditRpc);
  const seeSensitive = can(session, "view_sensitive");
  const { data: sensitive } = seeSensitive
    ? await supabase.from("farmer_sensitive").select("*").eq("farmer_id", id).maybeSingle()
    : { data: null };
  const { data: present } = !seeSensitive ? await supabase.rpc("farmer_sensitive_present", { p_farmer_id: id }) : { data: null };
  const path = `/farmers/${id}`;
  const pondName = (pid: string) => ponds?.find((p) => p.id === pid)?.name ?? "—";

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/farmers", label: "Farmers" }]}
        title={<span className="flex items-center gap-3">{f.full_name} <StatusBadge status={f.verification_status} /></span>}
        description={<span className="font-mono">{f.code}</span>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
            <CardContent>
              <DetailList items={[
                ["Mobile", f.mobile], ["Email", f.email], ["Village", f.village], ["Mandal", f.mandal],
                ["District", f.district], ["State", f.state], ["PIN code", f.pincode], ["Address", f.address],
                ["Identity verification", <StatusBadge key="i" status={f.identity_verification_status} />],
                ["Assigned field officer", officer?.full_name ?? "Unassigned"], ["Registered", fmtDate(f.created_at)],
                ["Linked login", f.profile_id ? "Yes" : "No"],
              ]} />
            </CardContent>
          </Card>

          {canEdit && f.verification_status !== "approved" && (
            <Card>
              <CardHeader><CardTitle>Edit details</CardTitle><CardDescription>Allowed until the record is verified.</CardDescription></CardHeader>
              <CardContent>
                <ActionForm action={updateFarmer}>
                  <input type="hidden" name="id" value={f.id} />
                  <FarmerFields f={f} />
                  <SubmitButton className="justify-self-start">Save changes</SubmitButton>
                </ActionForm>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Farms and ponds</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              {(farms ?? []).map((farm) => (
                <div key={farm.id} className="rounded-lg border">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2.5">
                    <div>
                      <p className="font-medium">{farm.name} <span className="font-mono text-xs text-muted-foreground">{farm.code}</span></p>
                      <p className="text-xs text-muted-foreground">
                        {[farm.village, farm.mandal, farm.district].filter(Boolean).join(", ")}
                        {farm.total_area_acres && ` · ${farm.total_area_acres} acres`}
                      </p>
                    </div>
                    <StatusBadge status={farm.verification_status} />
                  </div>
                  <Table>
                    <THead><TR><TH>Pond</TH><TH>Area</TH><TH>Type</TH><TH>Tenure</TH><TH>GPS</TH><TH>Status</TH></TR></THead>
                    <TBody>
                      {(ponds ?? []).filter((p) => p.farm_id === farm.id).map((p) => (
                        <TR key={p.id}>
                          <TD><Link href={`/ponds/${p.id}`} className="font-medium text-primary hover:underline">{p.name}</Link> <span className="font-mono text-xs text-muted-foreground">{p.code}</span></TD>
                          <TD>{p.area_acres} ac{p.depth_m && ` · ${p.depth_m} m`}</TD>
                          <TD className="capitalize">{String(p.pond_type).replace(/_/g, " ")}</TD>
                          <TD className="capitalize">{p.ownership_type}</TD>
                          <TD className="font-mono text-xs">{Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}</TD>
                          <TD><StatusBadge status={p.verification_status} /></TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                  {canEdit && (
                    <details className="border-t px-4 py-3">
                      <summary className="flex cursor-pointer items-center gap-1 text-sm font-medium text-primary"><Plus className="size-4" /> Register a pond</summary>
                      <ActionForm action={createPond} resetOnSuccess className="mt-3">
                        <input type="hidden" name="farm_id" value={farm.id} />
                        <div className="grid gap-3 sm:grid-cols-4">
                          <Field label="Pond name / no." required><Input name="name" required /></Field>
                          <Field label="Area (acres)" required><Input name="area_acres" type="number" step="0.01" min="0.01" required /></Field>
                          <Field label="Depth (m)"><Input name="depth_m" type="number" step="0.1" /></Field>
                          <Field label="Pond type">
                            <Select name="pond_type" defaultValue="earthen">
                              <option value="earthen">Earthen</option><option value="earthen_lined">Earthen, HDPE lined</option>
                              <option value="concrete">Concrete</option><option value="nursery">Nursery</option><option value="biofloc">Biofloc tank</option>
                            </Select>
                          </Field>
                          <Field label="Latitude" required><Input name="latitude" type="number" step="0.000001" required /></Field>
                          <Field label="Longitude" required><Input name="longitude" type="number" step="0.000001" required /></Field>
                          <Field label="Water source"><Input name="water_source" placeholder="Canal, borewell, creek…" /></Field>
                          <Field label="Water type">
                            <Select name="water_type" defaultValue="brackish"><option>freshwater</option><option>brackish</option><option>saline</option></Select>
                          </Field>
                          <Field label="Ownership">
                            <Select name="ownership_type" defaultValue="owned"><option value="owned">Owned</option><option value="leased">Leased</option></Select>
                          </Field>
                          <Field label="Lessor (if leased)"><Input name="lessor_name" /></Field>
                          <Field label="Lease start"><Input name="lease_start" type="date" /></Field>
                          <Field label="Lease end"><Input name="lease_end" type="date" /></Field>
                        </div>
                        <GpsButton />
                        <Field label="Pond photographs"><Input type="file" name="photos" multiple accept="image/*" capture="environment" /></Field>
                        <SubmitButton size="sm" className="justify-self-start">Register pond</SubmitButton>
                      </ActionForm>
                    </details>
                  )}
                </div>
              ))}
              {canEdit && (
                <details className="rounded-lg border border-dashed px-4 py-3">
                  <summary className="flex cursor-pointer items-center gap-1 text-sm font-medium text-primary"><Plus className="size-4" /> Add a farm</summary>
                  <ActionForm action={createFarm} resetOnSuccess className="mt-3">
                    <input type="hidden" name="farmer_id" value={f.id} />
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field label="Farm name" required><Input name="name" required /></Field>
                      <Field label="Village"><Input name="village" defaultValue={f.village ?? ""} /></Field>
                      <Field label="Mandal"><Input name="mandal" defaultValue={f.mandal ?? ""} /></Field>
                      <Field label="District" required>
                        <Select name="district" defaultValue={f.district}>{ANDHRA_DISTRICTS.map((d) => <option key={d}>{d}</option>)}</Select>
                      </Field>
                      <Field label="Total area (acres)"><Input name="total_area_acres" type="number" step="0.01" /></Field>
                      <Field label="Ownership info"><Input name="ownership_info" placeholder="Owned / leased / mixed" /></Field>
                      <Field label="Latitude"><Input name="latitude" type="number" step="0.000001" /></Field>
                      <Field label="Longitude"><Input name="longitude" type="number" step="0.000001" /></Field>
                    </div>
                    <Field label="Location description"><Textarea name="location_text" rows={2} /></Field>
                    <GpsButton />
                    <Field label="Farm photographs"><Input type="file" name="photos" multiple accept="image/*" /></Field>
                    <SubmitButton size="sm" className="justify-self-start">Add farm</SubmitButton>
                  </ActionForm>
                </details>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Cultivation cycles</CardTitle>
              {canEdit && <Link href={`/cultures/new?farmer=${f.id}`} className={buttonVariants({ size: "sm", variant: "outline" })}><Plus /> New culture</Link>}
            </CardHeader>
            <CardContent>
              {!cultures?.length ? <p className="text-sm text-muted-foreground">No cultures recorded.</p> : (
                <Table>
                  <THead><TR><TH>Culture</TH><TH>Pond</TH><TH>Species</TH><TH>Stocked</TH><TH>Status</TH><TH>Verification</TH></TR></THead>
                  <TBody>
                    {cultures.map((c) => (
                      <TR key={c.id}>
                        <TD><Link href={`/cultures/${c.id}`} className="font-mono text-xs text-primary hover:underline">{c.code}</Link></TD>
                        <TD>{pondName(c.pond_id)}</TD><TD>{speciesLabel(c.species)}</TD><TD>{fmtDate(c.stocking_date)}</TD>
                        <TD><StatusBadge status={c.status} /></TD><TD><StatusBadge status={c.verification_status} /></TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Photos and documents</CardTitle></CardHeader>
            <CardContent><Attachments entityType="farmer" entityId={f.id} path={path} canUpload={canEdit} /></CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <VerificationPanel session={session} entity="farmer" entityId={f.id} status={f.verification_status} path={path} canEdit={canEdit} title="Farmer verification" />
          {(farms ?? []).filter((x) => x.verification_status !== "approved").map((farm) => (
            <VerificationPanel key={farm.id} session={session} entity="farm" entityId={farm.id} status={farm.verification_status} path={path} canEdit={canEdit} title={`Farm: ${farm.name}`} />
          ))}
          <Card>
            <CardHeader>
              <CardTitle>Sensitive verification data</CardTitle>
              <CardDescription>MPEDA enrolment and identity documents. Restricted access.</CardDescription>
            </CardHeader>
            <CardContent>
              {seeSensitive ? (
                <ActionForm action={updateSensitive}>
                  <input type="hidden" name="farmer_id" value={f.id} />
                  <Field label="MPEDA enrolment no."><Input name="mpeda_enrolment_no" defaultValue={sensitive?.mpeda_enrolment_no ?? ""} /></Field>
                  <Field label="ID document type"><Input name="id_document_type" defaultValue={sensitive?.id_document_type ?? ""} /></Field>
                  <Field label="Notes"><Textarea name="notes" rows={2} defaultValue={sensitive?.notes ?? ""} /></Field>
                  {sensitive?.id_document_path && <p className="text-xs text-muted-foreground">ID document on file.</p>}
                  <SubmitButton size="sm" variant="outline" className="justify-self-start">Save</SubmitButton>
                </ActionForm>
              ) : (
                <DetailList cols={2} items={[
                  ["MPEDA number", present?.mpeda_recorded ? "Recorded (hidden)" : "Not recorded"],
                  ["ID document", present?.id_document_recorded ? "Recorded (hidden)" : "Not recorded"],
                ]} />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
