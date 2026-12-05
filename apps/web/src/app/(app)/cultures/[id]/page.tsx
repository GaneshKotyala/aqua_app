import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Attachments } from "@/components/attachments";
import { DetailList, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { VerificationPanel } from "@/components/verification-panel";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { CULTURE_EVENT_TYPES, speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtKg, fmtNum, humanize, today } from "@/lib/utils";
import { addCultureEvent, recordHarvest, setCultureStatus } from "../actions";
import { CultureEventForm } from "../event-form";

const STAGES = [
  { key: "initial", title: "Stage 1 · Initial cultivation" },
  { key: "mid", title: "Stage 2 · Mid-cultivation" },
  { key: "final", title: "Stage 3 · Final cultivation" },
  { key: "other", title: "Notes" },
] as const;

export default async function CulturePage({ params }: PageProps<"/cultures/[id]">) {
  const session = await requireUser(["super_admin", "admin", "field_officer", "verifier", "farmer"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("cultures")
    .select("*, pond:ponds(id, name, code, area_acres), farmer:farmers(id, full_name, code, district)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: events }, { data: harvests }, { data: canEditRpc }] = await Promise.all([
    supabase.from("culture_events").select("*").eq("culture_id", id).order("event_date").order("created_at"),
    supabase.from("harvests").select("*").eq("culture_id", id).order("harvest_date"),
    supabase.rpc("can_edit_farmer", { p_farmer_id: c.farmer_id }),
  ]);
  const harvestIds = (harvests ?? []).map((h) => h.id);
  const { data: balances } = harvestIds.length
    ? await supabase.from("harvest_balances").select("*").in("harvest_id", harvestIds)
    : { data: [] };
  const recorderIds = [...new Set((events ?? []).map((e) => e.recorded_by).filter(Boolean))];
  const { data: names } = recorderIds.length ? await supabase.from("profile_directory").select("id, full_name").in("id", recorderIds) : { data: [] };
  const nameOf = (uid: string) => names?.find((n) => n.id === uid)?.full_name ?? "—";

  const canEdit = Boolean(canEditRpc);
  const role = session.profile.role;
  const open = ["planned", "active", "harvesting"].includes(c.status);
  const pond = c.pond as { id: string; name: string; code: string; area_acres: number };
  const farmer = c.farmer as { id: string; full_name: string; code: string; district: string };
  const days = Math.round(((c.actual_harvest_date ? new Date(c.actual_harvest_date) : new Date()).getTime() - new Date(c.stocking_date).getTime()) / 86400000);
  const path = `/cultures/${id}`;
  const totalHarvest = (harvests ?? []).reduce((s, h) => s + Number(h.quantity_kg), 0);

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/cultures", label: "Cultures" }]}
        title={<span className="flex flex-wrap items-center gap-3">{c.code} <StatusBadge status={c.status} /> <StatusBadge status={c.verification_status} /></span>}
        description={`${speciesLabel(c.species)} · ${farmer.full_name} · ${pond.name}`}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>Culture details</CardTitle></CardHeader>
            <CardContent>
              <DetailList cols={4} items={[
                ["Farmer", role === "farmer" ? farmer.full_name : <Link key="f" className="text-primary hover:underline" href={`/farmers/${farmer.id}`}>{farmer.full_name}</Link>],
                ["Pond", <Link key="p" className="text-primary hover:underline" href={`/ponds/${pond.id}`}>{pond.name} ({pond.code})</Link>],
                ["Species", speciesLabel(c.species)], ["Culture type", humanize(c.culture_type)],
                ["Seed supplier", c.seed_supplier], ["Hatchery code", c.seed_hatchery_code], ["Seed quantity", fmtNum(c.seed_quantity)],
                ["Stocking density", c.stocking_density_per_m2 ? `${c.stocking_density_per_m2} /m²` : "—"],
                ["Stocking date", fmtDate(c.stocking_date)], ["Expected harvest", fmtDate(c.expected_harvest_date)],
                ["Actual harvest", fmtDate(c.actual_harvest_date)], ["Days of culture", `${days} days`],
                ["Total harvested", fmtKg(totalHarvest)],
                ...(c.overlap_exception_reason ? [["Overlap exception", c.overlap_exception_reason] as [string, string]] : []),
              ]} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Lifecycle timeline</CardTitle><CardDescription>Every observation and inspection is kept as its own record.</CardDescription></CardHeader>
            <CardContent className="grid gap-5">
              {STAGES.map((st) => {
                const evs = (events ?? []).filter((e) => e.stage === st.key);
                if (!evs.length && st.key === "other") return null;
                return (
                  <div key={st.key}>
                    <p className="mb-2 text-sm font-semibold">{st.title}</p>
                    {!evs.length ? <p className="text-sm text-muted-foreground">No records yet.</p> : (
                      <ol className="relative grid gap-3 border-l pl-4">
                        {evs.map((e) => (
                          <li key={e.id} className="relative">
                            <span className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${e.is_inspection ? "bg-success" : "bg-primary"}`} />
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="font-medium">{CULTURE_EVENT_TYPES.find((t) => t.value === e.event_type)?.label ?? humanize(e.event_type)}</span>
                              {e.is_inspection && <Badge variant="success">Inspection</Badge>}
                              <span className="text-muted-foreground">{fmtDate(e.event_date)} · {nameOf(e.recorded_by)}</span>
                            </div>
                            {Object.keys(e.data ?? {}).length > 0 && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {Object.entries(e.data as Record<string, unknown>).map(([k, v]) => `${humanize(k)}: ${typeof v === "boolean" ? (v ? "Yes" : "No") : v}`).join(" · ")}
                              </p>
                            )}
                            {e.remarks && <p className="mt-0.5 text-sm">{e.remarks}</p>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })}
              {(canEdit || role === "verifier") && c.status !== "completed" && c.status !== "abandoned" && (
                <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium text-primary">Add a record or inspection</summary>
                  <div className="mt-3"><CultureEventForm cultureId={c.id} action={addCultureEvent} verifierOnly={!canEdit} today={today()} /></div>
                </details>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Harvests</CardTitle><CardDescription>Partial harvests are supported. Quantities are tracked to prevent overselling.</CardDescription></CardHeader>
            <CardContent className="grid gap-4">
              {(harvests ?? []).length > 0 && (
                <Table>
                  <THead><TR><TH>Harvest</TH><TH>Date</TH><TH>Quantity</TH><TH>Rejected</TH><TH>Procured</TH><TH>Available</TH><TH>Grade</TH><TH>Status</TH></TR></THead>
                  <TBody>{harvests!.map((h) => {
                    const b = balances?.find((x) => x.harvest_id === h.id);
                    return (
                      <TR key={h.id}>
                        <TD><Link href={`/harvests?focus=${h.id}`} className="font-mono text-xs text-primary hover:underline">{h.code}</Link>{h.is_partial && <span className="ml-1 text-xs text-muted-foreground">partial</span>}</TD>
                        <TD>{fmtDate(h.harvest_date)}</TD><TD>{fmtKg(h.quantity_kg)}</TD><TD>{fmtKg(h.rejected_kg)}</TD>
                        <TD>{b ? fmtKg(b.procured_kg) : "—"}</TD><TD className="font-medium">{b ? fmtKg(b.available_kg) : "—"}</TD>
                        <TD>{[h.size_grade, h.quality_grade].filter(Boolean).join(" · ") || "—"}</TD>
                        <TD><StatusBadge status={h.verification_status} /></TD>
                      </TR>
                    );
                  })}</TBody>
                </Table>
              )}
              {canEdit && (c.status === "active" || c.status === "harvesting") && (
                <details className="rounded-lg border p-3" open={!harvests?.length}>
                  <summary className="cursor-pointer text-sm font-medium text-primary">Record a harvest</summary>
                  <ActionForm action={recordHarvest} resetOnSuccess className="mt-3">
                    <input type="hidden" name="culture_id" value={c.id} />
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Field label="Harvest date" required><Input type="date" name="harvest_date" defaultValue={today()} max={today()} required /></Field>
                      <Field label="Quantity (kg)" required><Input type="number" step="0.01" min="0.01" name="quantity_kg" required /></Field>
                      <Field label="Rejected (kg)"><Input type="number" step="0.01" min="0" name="rejected_kg" /></Field>
                      <Field label="Count per kg"><Input type="number" min="1" name="count_per_kg" /></Field>
                      <Field label="Size grade"><Input name="size_grade" placeholder="e.g. 40 count" /></Field>
                      <Field label="Quality grade"><Select name="quality_grade" defaultValue="A"><option>A</option><option>B</option><option>C</option></Select></Field>
                      <Field label="Harvest method" className="sm:col-span-2"><Input name="harvest_method" placeholder="Drag net, ice-killed…" /></Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_partial" /> Partial harvest (culture continues)</label>
                    <Field label="Photographs"><Input type="file" name="photos" multiple accept="image/*" capture="environment" /></Field>
                    <SubmitButton size="sm" className="justify-self-start">Save harvest</SubmitButton>
                  </ActionForm>
                </details>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Photos and documents</CardTitle></CardHeader>
            <CardContent><Attachments entityType="culture" entityId={c.id} path={path} canUpload={canEdit} /></CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <VerificationPanel session={session} entity="culture" entityId={c.id} status={c.verification_status} path={path} canEdit={canEdit} title="Culture verification" />
          {(harvests ?? []).filter((h) => h.verification_status !== "approved").map((h) => (
            <VerificationPanel key={h.id} session={session} entity="harvest" entityId={h.id} status={h.verification_status} path={path} canEdit={canEdit} title={`Harvest ${h.code} · ${fmtKg(h.quantity_kg)}`} />
          ))}
          {canEdit && open && (
            <Card>
              <CardHeader><CardTitle>Close culture</CardTitle></CardHeader>
              <CardContent>
                <ActionForm action={setCultureStatus} confirm="Close this culture? No further harvests can be recorded.">
                  <input type="hidden" name="culture_id" value={c.id} />
                  <Select name="status" defaultValue="completed"><option value="completed">Mark completed</option><option value="abandoned">Mark abandoned (crop loss)</option></Select>
                  <SubmitButton size="sm" variant="outline" className="justify-self-start">Update status</SubmitButton>
                </ActionForm>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
