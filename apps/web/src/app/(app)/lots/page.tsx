import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn, fmtDate, fmtKg, humanize } from "@/lib/utils";

export const metadata = { title: "Incoming lots" };

export default async function LotsPage({ searchParams }: PageProps<"/lots">) {
  const session = await requireUser(["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: lots }, { data: bal }] = await Promise.all([
    supabase.from("incoming_lots").select("*, plant:organizations(name), sources:incoming_lot_sources(quantity_kg, procurement:procurements(code, farmer:farmers(full_name)))").order("received_date", { ascending: false }).limit(200),
    supabase.from("lot_balances").select("*"),
  ]);
  const canAdd = ["plant_manager", "admin", "super_admin"].includes(session.profile.role);
  return (
    <>
      <PageHeader title="Incoming lots" description="Raw material received at processing plants, with its source procurements."
        actions={canAdd && <div className="flex gap-2"><Link href="/lots/new" className={buttonVariants()}><Plus /> Receive lot</Link><Link href="/batches/new" className={buttonVariants({ variant: "outline" })}>Start processing batch</Link></div>} />
      {!lots?.length ? <EmptyState title="No lots received yet" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Lot</TH><TH>Plant</TH><TH>Received</TH><TH>Sources</TH><TH className="text-right">Received</TH><TH className="text-right">Rejected</TH><TH className="text-right">Remaining</TH><TH>Inspection</TH><TH>Status</TH></TR></THead>
            <TBody>
              {lots.map((l) => {
                const b = bal?.find((x) => x.lot_id === l.id);
                const srcs = l.sources as unknown as { quantity_kg: number; procurement: { code: string; farmer: { full_name: string } | null } }[];
                const insp = l.inspection as Record<string, string | number>;
                return (
                  <TR key={l.id} className={cn(sp.focus === l.id && "bg-accent/60")}>
                    <TD className="font-mono text-xs">{l.code}</TD>
                    <TD>{(l.plant as unknown as { name: string })?.name}</TD>
                    <TD>{fmtDate(l.received_date)}</TD>
                    <TD className="text-xs">{srcs.map((s) => <span key={s.procurement.code} className="block">{s.procurement.code} · {s.procurement.farmer?.full_name ?? "—"} · {fmtKg(s.quantity_kg)}</span>)}</TD>
                    <TD className="text-right">{fmtKg(l.received_kg)}</TD>
                    <TD className="text-right">{fmtKg(l.rejected_kg)}</TD>
                    <TD className="text-right font-medium">{fmtKg(b?.remaining_kg)}</TD>
                    <TD className="max-w-56 text-xs text-muted-foreground">{Object.entries(insp ?? {}).map(([k, v]) => `${humanize(k)}: ${v}`).join(" · ") || "—"}</TD>
                    <TD><StatusBadge status={l.status} /></TD>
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
