import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { productFormLabel, speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtKg } from "@/lib/utils";

export const metadata = { title: "Processing & packaging" };

export default async function BatchesPage() {
  const session = await requireUser(["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"]);
  const supabase = await createClient();
  const [{ data }, { data: bal }] = await Promise.all([
    supabase.from("processing_batches").select("id, code, species, product_form, grading, raw_weight_kg, processed_weight_kg, rejected_kg, wastage_kg, processing_date, status, plant:organizations(name), packages(count), batch_sources(lot_id)").order("processing_date", { ascending: false }).limit(200),
    supabase.from("batch_balances").select("*"),
  ]);
  const canAdd = ["plant_manager", "admin", "super_admin"].includes(session.profile.role);
  return (
    <>
      <PageHeader title="Processing & packaging" description="Processing batches, their source lots, and the packages (QR codes) made from them."
        actions={canAdd && <Link href="/batches/new" className={buttonVariants()}><Plus /> New batch</Link>} />
      {!data?.length ? <EmptyState title="No processing batches yet" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Batch</TH><TH>Plant</TH><TH>Date</TH><TH>Product</TH><TH>Source lots</TH><TH className="text-right">Raw</TH><TH className="text-right">Processed</TH><TH className="text-right">Yield</TH><TH className="text-right">Packages</TH><TH>Status</TH></TR></THead>
            <TBody>
              {data.map((b) => {
                const pk = (b.packages as unknown as { count: number }[])?.[0]?.count ?? 0;
                const lots = new Set((b.batch_sources as { lot_id: string }[]).map((s) => s.lot_id)).size;
                const bb = bal?.find((x) => x.batch_id === b.id);
                return (
                  <TR key={b.id}>
                    <TD><Link href={`/batches/${b.id}`} className="font-mono text-xs text-primary hover:underline">{b.code}</Link></TD>
                    <TD>{(b.plant as unknown as { name: string })?.name}</TD>
                    <TD>{fmtDate(b.processing_date)}</TD>
                    <TD>{productFormLabel(b.product_form)}<span className="block text-xs text-muted-foreground">{speciesLabel(b.species).split(" (")[0]}{b.grading && ` · ${b.grading}`}</span></TD>
                    <TD>{lots}{lots > 1 && <span className="ml-1 text-xs text-muted-foreground">(merged)</span>}</TD>
                    <TD className="text-right">{fmtKg(b.raw_weight_kg)}</TD>
                    <TD className="text-right">{fmtKg(b.processed_weight_kg)}</TD>
                    <TD className="text-right">{b.processed_weight_kg ? `${Math.round((Number(b.processed_weight_kg) / Number(b.raw_weight_kg)) * 100)}%` : "—"}</TD>
                    <TD className="text-right">{pk}<span className="block text-xs text-muted-foreground">{bb && Number(bb.unpackaged_kg) > 0 ? `${fmtKg(bb.unpackaged_kg)} unpacked` : ""}</span></TD>
                    <TD><StatusBadge status={b.status} /></TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
