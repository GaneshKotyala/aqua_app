import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Cultures" };

export default async function CulturesPage({ searchParams }: PageProps<"/cultures">) {
  const session = await requireUser(["super_admin", "admin", "field_officer", "verifier", "farmer"]);
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const supabase = await createClient();
  let q = supabase.from("cultures")
    .select("id, code, species, stocking_date, expected_harvest_date, actual_harvest_date, status, verification_status, pond:ponds(name, code), farmer:farmers(full_name, district)")
    .order("stocking_date", { ascending: false }).limit(300);
  if (status === "in_progress") q = q.in("status", ["planned", "active", "harvesting"]);
  else if (status) q = q.eq("status", status);
  const { data } = await q;
  const canAdd = ["field_officer", "admin", "super_admin"].includes(session.profile.role);
  return (
    <>
      <PageHeader title="Cultivation cycles" actions={canAdd && <Link href="/cultures/new" className={buttonVariants()}><Plus /> New culture</Link>} />
      <form className="mb-4 flex gap-2">
        <Select name="status" defaultValue={status} className="w-56">
          <option value="">All cultures</option><option value="in_progress">In progress</option>
          <option value="completed">Completed</option><option value="abandoned">Abandoned</option>
        </Select>
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
      </form>
      {!data?.length ? <EmptyState title="No cultures found" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Culture ID</TH><TH>Farmer</TH><TH>Pond</TH><TH>Species</TH><TH>Stocked</TH><TH>Expected / actual harvest</TH><TH>Status</TH><TH>Verification</TH></TR></THead>
            <TBody>
              {data.map((c) => {
                const pond = c.pond as unknown as { name: string; code: string };
                const farmer = c.farmer as unknown as { full_name: string; district: string };
                return (
                  <TR key={c.id}>
                    <TD><Link href={`/cultures/${c.id}`} className="font-mono text-xs text-primary hover:underline">{c.code}</Link></TD>
                    <TD>{farmer?.full_name}<span className="block text-xs text-muted-foreground">{farmer?.district}</span></TD>
                    <TD>{pond?.name}</TD><TD>{speciesLabel(c.species)}</TD><TD>{fmtDate(c.stocking_date)}</TD>
                    <TD>{c.actual_harvest_date ? fmtDate(c.actual_harvest_date) : <span className="text-muted-foreground">{fmtDate(c.expected_harvest_date)}</span>}</TD>
                    <TD><StatusBadge status={c.status} /></TD><TD><StatusBadge status={c.verification_status} /></TD>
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
