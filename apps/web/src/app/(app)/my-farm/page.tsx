import Link from "next/link";
import { DetailList, EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtInr, fmtKg } from "@/lib/utils";

export const metadata = { title: "My farm" };

export default async function MyFarmPage() {
  const session = await requireUser(["farmer"]);
  const supabase = await createClient();
  const { data: f } = await supabase.from("farmers").select("*").eq("profile_id", session.profile.id).maybeSingle();
  if (!f) {
    return (
      <>
        <PageHeader title="My farm" />
        <EmptyState title="Your account is not linked to a farmer record yet">
          A field officer registers your farm and ponds. Once they use the same mobile number or email as your
          account, your records appear here automatically after approval.
        </EmptyState>
      </>
    );
  }
  const [{ data: ponds }, { data: procurements }] = await Promise.all([
    supabase.from("ponds").select("id, code, name, area_acres, ownership_type, verification_status").eq("farmer_id", f.id),
    supabase.from("procurements").select("id, code, procurement_date, species, quantity_kg, price_per_kg, total_amount, amount_paid, payment_status, buyer:organizations!procurements_buyer_org_id_fkey(name)").eq("farmer_id", f.id).order("procurement_date", { ascending: false }),
  ]);
  return (
    <>
      <PageHeader title="My farm" description={<span className="font-mono">{f.code}</span>} />
      <div className="grid gap-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Profile</CardTitle><StatusBadge status={f.verification_status} /></CardHeader>
          <CardContent>
            <DetailList items={[["Name", f.full_name], ["Mobile", f.mobile], ["Village", f.village], ["Mandal", f.mandal], ["District", f.district], ["Registered", fmtDate(f.created_at)]]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>My ponds</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <THead><TR><TH>Pond</TH><TH>Area</TH><TH>Owned / leased</TH><TH>Verification</TH></TR></THead>
              <TBody>{(ponds ?? []).map((p) => (
                <TR key={p.id}><TD><Link href={`/ponds/${p.id}`} className="text-primary hover:underline">{p.name}</Link> <span className="font-mono text-xs text-muted-foreground">{p.code}</span></TD>
                  <TD>{p.area_acres} ac</TD><TD className="capitalize">{p.ownership_type}</TD><TD><StatusBadge status={p.verification_status} /></TD></TR>
              ))}</TBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Sales and payments</CardTitle></CardHeader>
          <CardContent>
            {!procurements?.length ? <p className="text-sm text-muted-foreground">No sales recorded yet.</p> : (
              <Table>
                <THead><TR><TH>Date</TH><TH>Buyer</TH><TH>Quantity</TH><TH>Price / kg</TH><TH>Amount</TH><TH>Received</TH><TH>Payment</TH></TR></THead>
                <TBody>{procurements.map((r) => (
                  <TR key={r.id}>
                    <TD>{fmtDate(r.procurement_date)}</TD><TD>{(r.buyer as unknown as { name: string } | null)?.name ?? "—"}</TD>
                    <TD>{fmtKg(r.quantity_kg)}</TD><TD>{fmtInr(r.price_per_kg)}</TD><TD>{fmtInr(r.total_amount)}</TD><TD>{fmtInr(r.amount_paid)}</TD>
                    <TD><StatusBadge status={r.payment_status} /></TD>
                  </TR>))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
