import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime, humanize } from "@/lib/utils";

export const metadata = { title: "Verification queue" };

type Row = { entity_type: string; entity_id: string; code: string; title: string; subtitle: string; district: string; status: string; submitted_at: string; created_by: string };

export default async function VerificationsPage({ searchParams }: PageProps<"/verifications">) {
  const session = await requireUser(["super_admin", "admin", "verifier"]);
  const sp = await searchParams;
  const type = typeof sp.type === "string" ? sp.type : "";
  const supabase = await createClient();
  const { data } = await supabase.rpc("verification_queue");
  let rows = (data ?? []) as Row[];
  // look up the parent record for farms / harvests so the reviewer lands on a page with full context
  const farmIds = rows.filter((r) => r.entity_type === "farm").map((r) => r.entity_id);
  const harvestIds = rows.filter((r) => r.entity_type === "harvest").map((r) => r.entity_id);
  const [{ data: farms }, { data: harvests }] = await Promise.all([
    farmIds.length ? supabase.from("farms").select("id, farmer_id").in("id", farmIds) : Promise.resolve({ data: [] as { id: string; farmer_id: string }[] }),
    harvestIds.length ? supabase.from("harvests").select("id, culture_id").in("id", harvestIds) : Promise.resolve({ data: [] as { id: string; culture_id: string }[] }),
  ]);
  const href = (r: Row) => {
    switch (r.entity_type) {
      case "farmer": return `/farmers/${r.entity_id}`;
      case "farm": return `/farmers/${farms?.find((f) => f.id === r.entity_id)?.farmer_id}`;
      case "pond": return `/ponds/${r.entity_id}`;
      case "culture": return `/cultures/${r.entity_id}`;
      default: return `/cultures/${harvests?.find((h) => h.id === r.entity_id)?.culture_id}`;
    }
  };
  const counts = rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.entity_type]: (a[r.entity_type] ?? 0) + 1 }), {});
  if (type) rows = rows.filter((r) => r.entity_type === type);
  return (
    <>
      <PageHeader title="Verification queue" description="Records submitted by field officers that need review. Approved records are locked; you cannot verify records you created." />
      <div className="mb-4 flex flex-wrap gap-2">
        {["", "farmer", "farm", "pond", "culture", "harvest"].map((t) => (
          <Link key={t} href={t ? `/verifications?type=${t}` : "/verifications"} className={buttonVariants({ size: "sm", variant: type === t ? "default" : "outline" })}>
            {t ? humanize(t) + "s" : "All"} {t ? `(${counts[t] ?? 0})` : `(${Object.values(counts).reduce((a, b) => a + b, 0)})`}
          </Link>
        ))}
      </div>
      {!rows.length ? <EmptyState title="Nothing waiting for verification" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Type</TH><TH>Record</TH><TH>Details</TH><TH>District</TH><TH>Status</TH><TH>Submitted</TH><TH /></TR></THead>
            <TBody>
              {rows.map((r) => (
                <TR key={`${r.entity_type}-${r.entity_id}`}>
                  <TD><Badge variant="outline">{humanize(r.entity_type)}</Badge></TD>
                  <TD><span className="font-medium">{r.title}</span><span className="block font-mono text-xs text-muted-foreground">{r.code}</span></TD>
                  <TD className="text-muted-foreground">{r.subtitle}</TD>
                  <TD>{r.district}</TD>
                  <TD><StatusBadge status={r.status} /></TD>
                  <TD className="text-muted-foreground">{fmtDateTime(r.submitted_at)}</TD>
                  <TD>
                    {r.created_by === session.profile.id && session.profile.role === "verifier"
                      ? <span className="text-xs text-muted-foreground">Created by you</span>
                      : <Link href={href(r)} className={buttonVariants({ size: "sm" })}>Review</Link>}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
