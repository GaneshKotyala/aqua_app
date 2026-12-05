import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PondMap } from "./pond-map";

export const metadata = { title: "Ponds" };

export default async function PondsPage() {
  const session = await requireUser(["super_admin", "admin", "field_officer", "verifier", "farmer"]);
  const supabase = await createClient();
  const { data: ponds } = await supabase.from("ponds")
    .select("id, code, name, latitude, longitude, area_acres, ownership_type, verification_status, water_type, farmer:farmers(id, full_name, district), cultures(status)")
    .order("created_at", { ascending: false }).limit(500);
  const rows = (ponds ?? []).map((p) => ({
    ...p,
    farmer: p.farmer as unknown as { id: string; full_name: string; district: string } | null,
    active: (p.cultures as { status: string }[]).some((c) => ["active", "harvesting", "planned"].includes(c.status)),
  }));
  const farmerLink = session.profile.role !== "farmer";
  return (
    <>
      <PageHeader title="Ponds & map" description={`${rows.length} pond(s) · ${rows.filter((r) => r.active).length} with an active culture`} />
      {!rows.length ? <EmptyState title="No ponds registered yet" /> : (
        <div className="grid gap-4">
          <Card>
            <CardHeader><CardTitle>Pond locations</CardTitle></CardHeader>
            <CardContent>
              <PondMap points={rows.map((r) => ({ id: r.id, lat: Number(r.latitude), lng: Number(r.longitude), label: `${r.name} · ${r.farmer?.full_name ?? ""}`, active: r.active }))} />
            </CardContent>
          </Card>
          <Card>
            <Table>
              <THead><TR><TH>Pond</TH><TH>Farmer</TH><TH>District</TH><TH>Area</TH><TH>Tenure</TH><TH>Water</TH><TH>Culture</TH><TH>Status</TH></TR></THead>
              <TBody>
                {rows.map((p) => (
                  <TR key={p.id}>
                    <TD><Link className="font-medium text-primary hover:underline" href={`/ponds/${p.id}`}>{p.name}</Link> <span className="font-mono text-xs text-muted-foreground">{p.code}</span></TD>
                    <TD>{farmerLink && p.farmer ? <Link href={`/farmers/${p.farmer.id}`} className="hover:underline">{p.farmer.full_name}</Link> : p.farmer?.full_name}</TD>
                    <TD>{p.farmer?.district}</TD>
                    <TD>{p.area_acres} ac</TD>
                    <TD className="capitalize">{p.ownership_type}</TD>
                    <TD className="capitalize">{p.water_type ?? "—"}</TD>
                    <TD>{p.active ? <StatusBadge status="active" label="Active" /> : <span className="text-muted-foreground">Idle</span>}</TD>
                    <TD><StatusBadge status={p.verification_status} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </div>
      )}
    </>
  );
}
