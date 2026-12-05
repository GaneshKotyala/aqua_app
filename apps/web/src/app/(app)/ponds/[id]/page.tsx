import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Attachments } from "@/components/attachments";
import { MapEmbed } from "@/components/map-embed";
import { DetailList, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { VerificationPanel } from "@/components/verification-panel";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, humanize, today } from "@/lib/utils";
import { changeTenure } from "../../farmers/actions";

export default async function PondPage({ params }: PageProps<"/ponds/[id]">) {
  const session = await requireUser(["super_admin", "admin", "field_officer", "verifier", "farmer"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: p } = await supabase.from("ponds").select("*, farm:farms(name, code, district, mandal, village), farmer:farmers(id, full_name, code)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: tenures }, { data: cultures }, { data: canEditRpc }] = await Promise.all([
    supabase.from("pond_tenures").select("*").eq("pond_id", id).order("effective_from", { ascending: false }),
    supabase.from("cultures").select("id, code, species, stocking_date, actual_harvest_date, status, verification_status").eq("pond_id", id).order("stocking_date", { ascending: false }),
    supabase.rpc("can_edit_farmer", { p_farmer_id: p.farmer_id }),
  ]);
  const canEdit = Boolean(canEditRpc);
  const farm = p.farm as { name: string; code: string; district: string; mandal: string | null; village: string | null };
  const farmer = p.farmer as { id: string; full_name: string; code: string };
  const path = `/ponds/${id}`;
  return (
    <>
      <PageHeader
        crumbs={session.profile.role === "farmer" ? [{ href: "/ponds", label: "Ponds" }] : [{ href: "/farmers", label: "Farmers" }, { href: `/farmers/${farmer.id}`, label: farmer.full_name }]}
        title={<span className="flex items-center gap-3">{p.name} <StatusBadge status={p.verification_status} /></span>}
        description={<span className="font-mono">{p.code} · {farm.name}</span>}
        actions={canEdit && <Link href={`/cultures/new?pond=${p.id}`} className={buttonVariants()}><Plus /> New culture</Link>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>Pond details</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <DetailList items={[
                ["Farmer", `${farmer.full_name} (${farmer.code})`], ["Farm", `${farm.name} (${farm.code})`],
                ["Location", [farm.village, farm.mandal, farm.district].filter(Boolean).join(", ")],
                ["Area", `${p.area_acres} acres`], ["Depth", p.depth_m ? `${p.depth_m} m` : "—"], ["Pond type", humanize(p.pond_type)],
                ["Water source", p.water_source], ["Water type", humanize(p.water_type)], ["Ownership", humanize(p.ownership_type)],
                ["Registered", fmtDate(p.created_at)],
              ]} />
              <MapEmbed lat={Number(p.latitude)} lng={Number(p.longitude)} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Cultivation history</CardTitle></CardHeader>
            <CardContent>
              {!cultures?.length ? <p className="text-sm text-muted-foreground">No cultures yet.</p> : (
                <Table>
                  <THead><TR><TH>Culture</TH><TH>Species</TH><TH>Stocked</TH><TH>Harvested</TH><TH>Status</TH><TH>Verification</TH></TR></THead>
                  <TBody>{cultures.map((c) => (
                    <TR key={c.id}>
                      <TD><Link className="font-mono text-xs text-primary hover:underline" href={`/cultures/${c.id}`}>{c.code}</Link></TD>
                      <TD>{speciesLabel(c.species)}</TD><TD>{fmtDate(c.stocking_date)}</TD><TD>{fmtDate(c.actual_harvest_date)}</TD>
                      <TD><StatusBadge status={c.status} /></TD><TD><StatusBadge status={c.verification_status} /></TD>
                    </TR>))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Ownership & lease history</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              {session.profile.role === "farmer" || tenures ? (
                <Table>
                  <THead><TR><TH>Type</TH><TH>Lessor</TH><TH>Lease period</TH><TH>Effective</TH></TR></THead>
                  <TBody>{(tenures ?? []).map((t) => (
                    <TR key={t.id}>
                      <TD className="capitalize">{t.ownership_type}{!t.effective_to && <span className="ml-2 text-xs text-success">current</span>}</TD>
                      <TD>{t.lessor_name ?? "—"}</TD>
                      <TD>{t.lease_start ? `${fmtDate(t.lease_start)} – ${fmtDate(t.lease_end)}` : "—"}</TD>
                      <TD>{fmtDate(t.effective_from)} → {t.effective_to ? fmtDate(t.effective_to) : "now"}</TD>
                    </TR>))}
                  </TBody>
                </Table>
              ) : null}
              {canEdit && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-primary">Record an ownership / lease change</summary>
                  <ActionForm action={changeTenure} className="mt-3">
                    <input type="hidden" name="pond_id" value={p.id} />
                    <div className="grid gap-3 sm:grid-cols-5">
                      <Field label="Ownership"><Select name="ownership_type" defaultValue="leased"><option value="owned">Owned</option><option value="leased">Leased</option></Select></Field>
                      <Field label="Lessor"><Input name="lessor_name" /></Field>
                      <Field label="Lease start"><Input type="date" name="lease_start" /></Field>
                      <Field label="Lease end"><Input type="date" name="lease_end" /></Field>
                      <Field label="Effective from"><Input type="date" name="effective_from" defaultValue={today()} /></Field>
                    </div>
                    <SubmitButton size="sm" className="justify-self-start">Save change</SubmitButton>
                  </ActionForm>
                </details>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Photos</CardTitle></CardHeader>
            <CardContent><Attachments entityType="pond" entityId={p.id} path={path} canUpload={canEdit} /></CardContent>
          </Card>
        </div>
        <div className="grid content-start gap-4">
          <VerificationPanel session={session} entity="pond" entityId={p.id} status={p.verification_status} path={path} canEdit={canEdit} title="Pond verification" />
        </div>
      </div>
    </>
  );
}
