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
import { fmtDate, fmtInr, fmtKg } from "@/lib/utils";

export const metadata = { title: "Procurements" };

export default async function ProcurementsPage({ searchParams }: PageProps<"/procurements">) {
  const session = await requireUser(["super_admin", "admin", "buyer", "procurement_staff", "plant_manager", "farmer", "field_officer"]);
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const supabase = await createClient();
  let q = supabase.from("procurements")
    .select("id, code, procurement_date, species, product_grade, quantity_kg, price_per_kg, total_amount, amount_paid, payment_status, vehicle_number, farmer:farmers(full_name, district), buyer:organizations!procurements_buyer_org_id_fkey(name)")
    .order("procurement_date", { ascending: false }).limit(300);
  if (status) q = q.eq("payment_status", status);
  const { data } = await q;
  const canAdd = ["buyer", "procurement_staff", "admin", "super_admin"].includes(session.profile.role);
  const live = (data ?? []).filter((r) => r.payment_status !== "cancelled");
  const tot = live.reduce((a, r) => ({ kg: a.kg + Number(r.quantity_kg), v: a.v + Number(r.total_amount), p: a.p + Number(r.amount_paid) }), { kg: 0, v: 0, p: 0 });
  return (
    <>
      <PageHeader title="Procurements" description={`${fmtKg(tot.kg)} · ${fmtInr(tot.v)} total · ${fmtInr(tot.v - tot.p)} outstanding`}
        actions={canAdd && <Link href="/procurements/new" className={buttonVariants()}><Plus /> Record procurement</Link>} />
      <form className="mb-4 flex gap-2">
        <Select name="status" defaultValue={status} className="w-52">
          <option value="">All payment statuses</option><option value="pending">Pending payment</option>
          <option value="partially_paid">Partially paid</option><option value="paid">Fully paid</option><option value="cancelled">Cancelled</option>
        </Select>
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
      </form>
      {!data?.length ? <EmptyState title="No procurements yet" /> : (
        <Card>
          <Table>
            <THead><TR><TH>Procurement</TH><TH>Date</TH><TH>Farmer</TH><TH>Buyer</TH><TH>Species · grade</TH><TH className="text-right">Qty</TH><TH className="text-right">₹/kg</TH><TH className="text-right">Amount</TH><TH>Payment</TH></TR></THead>
            <TBody>
              {data.map((r) => {
                const farmer = r.farmer as unknown as { full_name: string; district: string } | null;
                const buyer = r.buyer as unknown as { name: string } | null;
                return (
                  <TR key={r.id}>
                    <TD><Link href={`/procurements/${r.id}`} className="font-mono text-xs text-primary hover:underline">{r.code}</Link></TD>
                    <TD>{fmtDate(r.procurement_date)}</TD>
                    <TD>{farmer?.full_name}<span className="block text-xs text-muted-foreground">{farmer?.district}</span></TD>
                    <TD>{buyer?.name}</TD>
                    <TD>{speciesLabel(r.species).split(" (")[0]}{r.product_grade && ` · ${r.product_grade}`}</TD>
                    <TD className="text-right">{fmtKg(r.quantity_kg)}</TD>
                    <TD className="text-right">{fmtInr(r.price_per_kg)}</TD>
                    <TD className="text-right">{fmtInr(r.total_amount)}</TD>
                    <TD><StatusBadge status={r.payment_status} /></TD>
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
