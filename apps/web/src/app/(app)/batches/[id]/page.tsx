import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, ExternalLink, Printer } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DetailList, PageHeader } from "@/components/page";
import { QrCode } from "@/components/qr-code";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { can, requireUser } from "@/lib/auth";
import { productFormLabel, speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtKg, humanize, today } from "@/lib/utils";
import { completeBatch, createPackagingRun, deactivateRun, setPackageStatus } from "../actions";

type Up = { lot_code: string; lot_qty_kg: number; procurement_code: string; procurement_qty_kg: number; harvest_code: string; harvest_date: string; culture_code: string; culture_id: string; pond_code: string; farmer_code: string; farmer_id: string };

export default async function BatchPage({ params, searchParams }: PageProps<"/batches/[id]">) {
  const session = await requireUser(["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"]);
  const { id } = await params;
  const sp = await searchParams;
  const showAll = sp.all === "1";
  const supabase = await createClient();
  const { data: b } = await supabase.from("processing_batches").select("*, plant:organizations(name)").eq("id", id).maybeSingle();
  if (!b) notFound();
  const [{ data: up }, { data: runs }, { data: pk, count }, { data: bal }, { data: scans }] = await Promise.all([
    supabase.rpc("trace_batch_upstream", { p_batch_id: id }),
    supabase.from("packaging_runs").select("*").eq("batch_id", id).order("created_at"),
    supabase.from("packages").select("id, code, public_token, status, status_reason, run_id", { count: "exact" }).eq("batch_id", id).order("code").limit(showAll ? 5000 : 24),
    supabase.from("batch_balances").select("*").eq("batch_id", id).maybeSingle(),
    supabase.from("qr_scans").select("package_id, packages!inner(batch_id)").eq("packages.batch_id", id),
  ]);
  const upstream = (up ?? []) as Up[];
  const role = session.profile.role;
  const canManage = (role === "plant_manager" && b.plant_org_id === session.profile.organization_id) || role === "admin" || role === "super_admin";
  const canQr = canManage && can(session, "deactivate_qr");
  const lots = [...new Map(upstream.map((u) => [u.lot_code, u])).values()];
  const farmers = new Set(upstream.map((u) => u.farmer_code));
  const farmLinks = role === "admin" || role === "super_admin";
  const runName = (rid: string) => runs?.find((r) => r.id === rid)?.product_name ?? "";
  return (
    <>
      <PageHeader crumbs={[{ href: "/batches", label: "Processing" }]}
        title={<span className="flex items-center gap-3">{b.code} <StatusBadge status={b.status} /></span>}
        description={`${productFormLabel(b.product_form)} · ${(b.plant as { name: string }).name}`}
        actions={<>
          <Link href={`/trace?q=${b.code}`} className={buttonVariants({ variant: "outline" })}>Full trace report</Link>
          {count ? <Link href={`/batches/${id}/labels`} className={buttonVariants({ variant: "outline" })}><Printer /> Print QR labels</Link> : null}
        </>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>Batch</CardTitle></CardHeader>
            <CardContent>
              <DetailList cols={4} items={[
                ["Species", speciesLabel(b.species)], ["Product form", productFormLabel(b.product_form)], ["Grading", b.grading],
                ["Method", b.processing_method], ["Processing date", fmtDate(b.processing_date)], ["Operator / line", b.operator_name],
                ["Raw weight", fmtKg(b.raw_weight_kg)], ["Processed weight", fmtKg(b.processed_weight_kg)], ["Rejected", fmtKg(b.rejected_kg)],
                ["Wastage", fmtKg(b.wastage_kg)], ["Yield", b.processed_weight_kg ? `${((Number(b.processed_weight_kg) / Number(b.raw_weight_kg)) * 100).toFixed(1)}%` : "—"],
                ["Packaged", `${fmtKg(bal?.packaged_kg)} (${count ?? 0} packs)`],
                ["Activities", (b.activities as { step: string }[]).map((a) => humanize(a.step)).join(" → ") || "—"],
                ["QR scans", String(scans?.length ?? 0)],
              ]} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Source lineage</CardTitle>
              <CardDescription>{lots.length} lot(s){lots.length > 1 ? " merged" : ""} · {farmers.size} farmer(s). These links are permanent.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <THead><TR><TH>Lot (kg used)</TH><TH>Procurement</TH><TH>Harvest</TH><TH>Culture</TH><TH>Pond</TH><TH>Farmer</TH></TR></THead>
                <TBody>{upstream.map((u) => (
                  <TR key={`${u.lot_code}-${u.procurement_code}`}>
                    <TD className="font-mono text-xs">{u.lot_code} <span className="font-sans text-muted-foreground">({fmtKg(u.lot_qty_kg)})</span></TD>
                    <TD className="font-mono text-xs">{u.procurement_code}</TD>
                    <TD className="font-mono text-xs">{u.harvest_code}<span className="block font-sans text-muted-foreground">{fmtDate(u.harvest_date)}</span></TD>
                    <TD className="font-mono text-xs">{farmLinks ? <Link className="text-primary hover:underline" href={`/cultures/${u.culture_id}`}>{u.culture_code}</Link> : u.culture_code}</TD>
                    <TD className="font-mono text-xs">{u.pond_code}</TD>
                    <TD className="font-mono text-xs">{farmLinks ? <Link className="text-primary hover:underline" href={`/farmers/${u.farmer_id}`}>{u.farmer_code}</Link> : u.farmer_code}</TD>
                  </TR>
                ))}</TBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div><CardTitle>Packages & QR codes</CardTitle><CardDescription>{count ?? 0} package(s), each with its own unpredictable public link.</CardDescription></div>
              {count ? <a href={`/api/export?type=packages&batch=${id}`} className={buttonVariants({ size: "sm", variant: "outline" })}><Download /> CSV</a> : null}
            </CardHeader>
            <CardContent className="grid gap-3">
              {(runs ?? []).map((r) => (
                <p key={r.id} className="text-sm"><b>{r.product_name}</b> · {r.package_count} × {Number(r.net_weight_kg)} kg · packed {fmtDate(r.packaging_date)}{r.expiry_date && ` · best before ${fmtDate(r.expiry_date)}`}</p>
              ))}
              {!!pk?.length && (
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {pk.map((p) => (
                    <div key={p.id} className="flex gap-3 rounded-lg border p-2">
                      <QrCode token={p.public_token} size={84} />
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="font-mono font-medium">{p.code}</p>
                        <p className="truncate text-muted-foreground">{runName(p.run_id)}</p>
                        <div className="mt-1"><StatusBadge status={p.status} /></div>
                        {p.status_reason && p.status === "deactivated" && <p className="mt-0.5 text-destructive">{p.status_reason}</p>}
                        <div className="mt-1 flex flex-wrap gap-2">
                          <a href={`/traceability/${p.public_token}`} target="_blank" className="inline-flex items-center gap-0.5 text-primary hover:underline">Public page <ExternalLink className="size-3" /></a>
                          <a href={`/api/qr/${p.public_token}`} className="text-primary hover:underline">PNG</a>
                        </div>
                        {canQr && (
                          <ActionForm action={setPackageStatus} className="mt-1 gap-1">
                            <input type="hidden" name="package_id" value={p.id} />
                            <input type="hidden" name="batch_id" value={id} />
                            <input type="hidden" name="active" value={p.status === "active" ? "false" : "true"} />
                            {p.status === "active" && <input name="reason" placeholder="Reason" className="h-7 rounded border px-2" required />}
                            <SubmitButton size="sm" variant={p.status === "active" ? "outline" : "secondary"} className="h-7">{p.status === "active" ? "Deactivate" : "Reactivate"}</SubmitButton>
                          </ActionForm>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {!showAll && (count ?? 0) > 24 && <Link href={`/batches/${id}?all=1`} className="text-sm text-primary hover:underline">Show all {count} packages</Link>}
            </CardContent>
          </Card>
        </div>

        {canManage && (
          <div className="grid content-start gap-4">
            {b.status === "in_progress" && (
              <Card>
                <CardHeader><CardTitle>Complete processing</CardTitle><CardDescription>Raw weight: {fmtKg(b.raw_weight_kg)}</CardDescription></CardHeader>
                <CardContent>
                  <ActionForm action={completeBatch}>
                    <input type="hidden" name="batch_id" value={id} />
                    <Field label="Processed weight (kg)" required><Input type="number" name="processed_weight_kg" step="0.01" min="0.01" max={b.raw_weight_kg} required /></Field>
                    <Field label="Rejected (kg)"><Input type="number" name="rejected_kg" step="0.01" min="0" defaultValue="0" /></Field>
                    <Field label="Wastage — heads, shells, etc. (kg)"><Input type="number" name="wastage_kg" step="0.01" min="0" defaultValue="0" /></Field>
                    <SubmitButton size="sm" className="justify-self-start">Save output</SubmitButton>
                  </ActionForm>
                </CardContent>
              </Card>
            )}
            {b.status === "completed" && Number(bal?.unpackaged_kg ?? 0) > 0 && (
              <Card>
                <CardHeader><CardTitle>Create packages</CardTitle><CardDescription>{fmtKg(bal?.unpackaged_kg)} available to pack</CardDescription></CardHeader>
                <CardContent>
                  <ActionForm action={createPackagingRun} resetOnSuccess>
                    <input type="hidden" name="batch_id" value={id} />
                    <Field label="Product name" required><Input name="product_name" defaultValue={`${speciesLabel(b.species).split(" (")[0]} — ${productFormLabel(b.product_form)}${b.grading ? ` (${b.grading})` : ""}`} required /></Field>
                    <Field label="Product type"><Input name="product_type" defaultValue={b.product_form} required /></Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Net weight / pack (kg)" required><Input type="number" name="net_weight_kg" step="0.001" min="0.001" required /></Field>
                      <Field label="Number of packs" required><Input type="number" name="package_count" min="1" max="5000" required /></Field>
                      <Field label="Packaging date"><Input type="date" name="packaging_date" defaultValue={today()} /></Field>
                      <Field label="Expiry date"><Input type="date" name="expiry_date" /></Field>
                    </div>
                    <Field label="Storage conditions"><Input name="storage_conditions" defaultValue="Store at -18 °C or below." /></Field>
                    <Field label="Product image (shown publicly)"><Input type="file" name="image" accept="image/jpeg,image/png,image/webp" /></Field>
                    <SubmitButton size="sm" className="justify-self-start">Generate packages & QR codes</SubmitButton>
                  </ActionForm>
                </CardContent>
              </Card>
            )}
            {canQr && !!count && (
              <Card>
                <CardHeader><CardTitle>Recall / deactivate all</CardTitle><CardDescription>Consumers scanning will see that the code was deactivated.</CardDescription></CardHeader>
                <CardContent>
                  <ActionForm action={deactivateRun} confirm="Deactivate every active QR code in this batch?">
                    <input type="hidden" name="batch_id" value={id} />
                    <Field label="Reason"><Input name="reason" required /></Field>
                    <SubmitButton size="sm" variant="destructive" className="justify-self-start">Deactivate all QR codes</SubmitButton>
                  </ActionForm>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </>
  );
}
