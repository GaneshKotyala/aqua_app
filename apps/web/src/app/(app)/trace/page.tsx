import Link from "next/link";
import { Search } from "lucide-react";
import { DetailList, EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { productFormLabel, speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtDateTime, fmtKg } from "@/lib/utils";
import { PrintButton } from "../batches/[id]/labels/print-button";

export const metadata = { title: "Trace lookup" };

type Up = { lot_code: string; lot_qty_kg: number; procurement_code: string; procurement_qty_kg: number; harvest_code: string; harvest_date: string; culture_code: string; pond_code: string; farmer_code: string };

export default async function TracePage({ searchParams }: PageProps<"/trace">) {
  await requireUser(["super_admin", "admin", "plant_manager", "buyer", "procurement_staff", "verifier"]);
  const sp = await searchParams;
  const raw = typeof sp.q === "string" ? sp.q.trim() : "";
  const q = raw.includes("/traceability/") ? raw.split("/traceability/")[1].split(/[?#]/)[0] : raw;
  const supabase = await createClient();

  let batchId: string | null = null;
  let pkg: { id: string; code: string; status: string; public_token: string; created_at: string } | null = null;
  let harvestId: string | null = null;
  if (q) {
    const up = q.toUpperCase();
    if (up.startsWith("AO-PRB-")) {
      batchId = (await supabase.from("processing_batches").select("id").eq("code", up).maybeSingle()).data?.id ?? null;
    } else if (up.startsWith("AO-HRV-")) {
      harvestId = (await supabase.from("harvests").select("id").eq("code", up).maybeSingle()).data?.id ?? null;
    } else {
      const col = up.startsWith("AO-PKG-") ? "code" : "public_token";
      const { data } = await supabase.from("packages").select("id, code, status, public_token, created_at, batch_id").eq(col, col === "code" ? up : q).maybeSingle();
      if (data) { pkg = data; batchId = data.batch_id; }
    }
  }

  const [batch, upstream, events, downstream] = await Promise.all([
    batchId ? supabase.from("processing_batches").select("*, plant:organizations(name)").eq("id", batchId).maybeSingle() : Promise.resolve({ data: null }),
    batchId ? supabase.rpc("trace_batch_upstream", { p_batch_id: batchId }) : Promise.resolve({ data: [] }),
    pkg ? supabase.from("qr_events").select("event, reason, created_at").eq("package_id", pkg.id).order("created_at") : Promise.resolve({ data: [] }),
    harvestId ? supabase.rpc("trace_harvest_downstream", { p_harvest_id: harvestId }) : Promise.resolve({ data: [] }),
  ]);
  const b = batch.data;
  const ups = (upstream.data ?? []) as Up[];
  const down = (downstream.data ?? []) as { procurement_code: string; lot_code: string; batch_id: string; batch_code: string; package_count: number; active_packages: number }[];

  return (
    <>
      <PageHeader title="Trace lookup" description="Trace backwards from a package or batch to every farm, or forwards from a harvest to every package (recall)."
        actions={(b || harvestId) && <PrintButton />} />
      <form className="no-print mb-6 flex max-w-xl gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input name="q" defaultValue={raw} placeholder="AO-PKG-…, AO-PRB-…, AO-HRV-…, or QR link" className="pl-8" />
        </div>
        <button className={buttonVariants()}>Trace</button>
      </form>

      {q && !b && !harvestId && <EmptyState title="No record found">Check the code, or you may not have access to this record.</EmptyState>}

      {b && (
        <div className="grid gap-4">
          {pkg && (
            <Card>
              <CardHeader className="flex-row items-center justify-between"><CardTitle>Package {pkg.code}</CardTitle><StatusBadge status={pkg.status} /></CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <Link href={`/traceability/${pkg.public_token}`} target="_blank" className="text-primary hover:underline">Open public traceability page</Link>
                <p className="text-muted-foreground">QR history: {(events.data ?? []).map((e) => `${e.event} (${fmtDateTime(e.created_at)})${e.reason ? ` – ${e.reason}` : ""}`).join(" · ")}</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Batch {b.code}</CardTitle><CardDescription>{(b.plant as { name: string }).name}</CardDescription></CardHeader>
            <CardContent>
              <DetailList cols={4} items={[
                ["Species", speciesLabel(b.species)], ["Product", productFormLabel(b.product_form)], ["Processed", fmtDate(b.processing_date)],
                ["Raw → processed", `${fmtKg(b.raw_weight_kg)} → ${fmtKg(b.processed_weight_kg)}`],
              ]} />
              <Link href={`/batches/${b.id}`} className="no-print mt-3 inline-block text-sm text-primary hover:underline">Open batch</Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Upstream lineage</CardTitle><CardDescription>Package → batch → lot → procurement → harvest → culture → pond → farmer</CardDescription></CardHeader>
            <CardContent>
              <Table>
                <THead><TR><TH>Lot</TH><TH>Procurement</TH><TH>Harvest</TH><TH>Culture</TH><TH>Pond</TH><TH>Farmer</TH></TR></THead>
                <TBody>{ups.map((u) => (
                  <TR key={`${u.lot_code}${u.procurement_code}`}>
                    <TD className="font-mono text-xs">{u.lot_code} ({fmtKg(u.lot_qty_kg)})</TD>
                    <TD className="font-mono text-xs">{u.procurement_code} ({fmtKg(u.procurement_qty_kg)})</TD>
                    <TD className="font-mono text-xs"><Link className="text-primary hover:underline" href={`/trace?q=${u.harvest_code}`}>{u.harvest_code}</Link> · {fmtDate(u.harvest_date)}</TD>
                    <TD className="font-mono text-xs">{u.culture_code}</TD><TD className="font-mono text-xs">{u.pond_code}</TD><TD className="font-mono text-xs">{u.farmer_code}</TD>
                  </TR>
                ))}</TBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {harvestId && (
        <Card>
          <CardHeader><CardTitle>Downstream from {q.toUpperCase()}</CardTitle><CardDescription>Every batch and package that contains product from this harvest. Use this for recalls.</CardDescription></CardHeader>
          <CardContent>
            {!down.length ? <p className="text-sm text-muted-foreground">This harvest has not reached a processing batch yet (or it is outside your access).</p> : (
              <Table>
                <THead><TR><TH>Procurement</TH><TH>Lot</TH><TH>Batch</TH><TH>Packages</TH><TH>Active QR codes</TH></TR></THead>
                <TBody>{down.map((d) => (
                  <TR key={`${d.lot_code}${d.batch_code}${d.procurement_code}`}>
                    <TD className="font-mono text-xs">{d.procurement_code}</TD><TD className="font-mono text-xs">{d.lot_code}</TD>
                    <TD><Link className="font-mono text-xs text-primary hover:underline" href={`/batches/${d.batch_id}`}>{d.batch_code}</Link></TD>
                    <TD>{d.package_count}</TD><TD>{d.active_packages}</TD>
                  </TR>
                ))}</TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
