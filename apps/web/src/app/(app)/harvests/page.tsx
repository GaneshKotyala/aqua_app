import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { cn, fmtDate, fmtKg } from "@/lib/utils";

export const metadata = { title: "Harvests" };

export default async function HarvestsPage({ searchParams }: PageProps<"/harvests">) {
  await requireUser(["super_admin", "admin", "field_officer", "verifier", "farmer"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data }, { data: bal }] = await Promise.all([
    supabase.from("harvests").select("id, code, harvest_date, species, quantity_kg, rejected_kg, size_grade, quality_grade, is_partial, verification_status, culture:cultures(id, code), farmer:farmers(full_name, district), pond:ponds(name)").order("harvest_date", { ascending: false }).limit(300),
    supabase.from("harvest_balances").select("*"),
  ]);
  const totals = (data ?? []).reduce((a, h) => ({ q: a.q + Number(h.quantity_kg), r: a.r + Number(h.rejected_kg) }), { q: 0, r: 0 });
  const procured = (bal ?? []).reduce((a, b) => a + Number(b.procured_kg), 0);
  return (
    <>
      <PageHeader title="Harvests" description={`${fmtKg(totals.q)} harvested · ${fmtKg(procured)} procured · ${fmtKg(totals.r)} rejected at farm`} />
      {!data?.length ? <EmptyState title="No harvests recorded" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Harvest</TH><TH>Culture</TH><TH>Farmer · Pond</TH><TH>Date</TH><TH>Species</TH><TH>Harvested</TH><TH>Procured</TH><TH>Available</TH><TH>Status</TH></TR></THead>
            <TBody>
              {data.map((h) => {
                const b = bal?.find((x) => x.harvest_id === h.id);
                const culture = h.culture as unknown as { id: string; code: string };
                const farmer = h.farmer as unknown as { full_name: string; district: string };
                const pond = h.pond as unknown as { name: string };
                return (
                  <TR key={h.id} className={cn(sp.focus === h.id && "bg-accent/60")}>
                    <TD className="font-mono text-xs">{h.code}{h.is_partial && <span className="ml-1 font-sans text-muted-foreground">partial</span>}</TD>
                    <TD><Link className="font-mono text-xs text-primary hover:underline" href={`/cultures/${culture.id}`}>{culture.code}</Link></TD>
                    <TD>{farmer?.full_name}<span className="block text-xs text-muted-foreground">{pond?.name} · {farmer?.district}</span></TD>
                    <TD>{fmtDate(h.harvest_date)}</TD><TD>{speciesLabel(h.species)}</TD>
                    <TD>{fmtKg(h.quantity_kg)}</TD><TD>{b ? fmtKg(b.procured_kg) : "—"}</TD>
                    <TD className="font-medium">{b ? fmtKg(b.available_kg) : "—"}</TD>
                    <TD><StatusBadge status={h.verification_status} /></TD>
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
