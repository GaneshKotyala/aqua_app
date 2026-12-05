import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtKg } from "@/lib/utils";

export const metadata = { title: "Available harvests" };

type Row = { harvest_id: string; harvest_code: string; harvest_date: string; species: string; size_grade: string | null; count_per_kg: number | null; quality_grade: string | null; available_kg: number; farmer_code: string; farmer_name: string; district: string; mandal: string | null; pond_code: string; culture_code: string };

export default async function AvailablePage() {
  await requireUser(["buyer", "procurement_staff", "admin", "super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.rpc("available_harvests");
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Available harvests" description="Verified harvests from verified ponds with stock remaining. Farmer contact details are shared only through your procurement process." />
      {!rows.length ? <EmptyState title="No verified stock available right now" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Harvest</TH><TH>Date</TH><TH>Species</TH><TH>Grade</TH><TH>Farmer</TH><TH>Location</TH><TH className="text-right">Available</TH><TH /></TR></THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.harvest_id}>
                  <TD className="font-mono text-xs">{r.harvest_code}<span className="block text-muted-foreground">{r.culture_code} · {r.pond_code}</span></TD>
                  <TD>{fmtDate(r.harvest_date)}</TD><TD>{speciesLabel(r.species)}</TD>
                  <TD>{[r.size_grade, r.count_per_kg ? `${r.count_per_kg}/kg` : null, r.quality_grade].filter(Boolean).join(" · ") || "—"}</TD>
                  <TD>{r.farmer_name}<span className="block font-mono text-xs text-muted-foreground">{r.farmer_code}</span></TD>
                  <TD>{[r.mandal, r.district].filter(Boolean).join(", ")}</TD>
                  <TD className="text-right font-semibold">{fmtKg(r.available_kg)}</TD>
                  <TD><Link href={`/procurements/new?harvest=${r.harvest_id}`} className={buttonVariants({ size: "sm" })}>Procure</Link></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
