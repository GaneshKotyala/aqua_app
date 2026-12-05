import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Attachments } from "@/components/attachments";
import { DetailList, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtDateTime, fmtInr, fmtKg } from "@/lib/utils";
import { cancelProcurement, updatePayment } from "../actions";

export default async function ProcurementPage({ params }: PageProps<"/procurements/[id]">) {
  const session = await requireUser(["super_admin", "admin", "buyer", "procurement_staff", "plant_manager", "farmer", "field_officer"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: r } = await supabase.from("procurements").select(`*,
      buyer:organizations!procurements_buyer_org_id_fkey(name),
      plant:organizations!procurements_destination_plant_org_id_fkey(name),
      farmer:farmers(id, code, full_name, village, mandal, district),
      pond:ponds(id, code, name), culture:cultures(id, code, stocking_date), harvest:harvests(code, harvest_date, quantity_kg)`).eq("id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: bal }, { data: lots }] = await Promise.all([
    supabase.from("procurement_balances").select("*").eq("procurement_id", id).maybeSingle(),
    supabase.from("incoming_lot_sources").select("quantity_kg, lot:incoming_lots(id, code, received_date, status)").eq("procurement_id", id),
  ]);
  const role = session.profile.role;
  const canManage = (["buyer", "procurement_staff"].includes(role) && r.buyer_org_id === session.profile.organization_id) || role === "admin" || role === "super_admin";
  const one = <T,>(x: unknown) => x as T;
  const farmer = one<{ id: string; code: string; full_name: string; village: string | null; mandal: string | null; district: string }>(r.farmer);
  const pond = one<{ id: string; code: string; name: string }>(r.pond);
  const culture = one<{ id: string; code: string; stocking_date: string }>(r.culture);
  const harvest = one<{ code: string; harvest_date: string; quantity_kg: number }>(r.harvest);
  const farmLinks = role !== "buyer" && role !== "procurement_staff" && role !== "plant_manager" && role !== "farmer";
  return (
    <>
      <PageHeader crumbs={[{ href: "/procurements", label: "Procurements" }]}
        title={<span className="flex items-center gap-3">{r.code} <StatusBadge status={r.payment_status} /></span>}
        description={`${fmtKg(r.quantity_kg)} ${speciesLabel(r.species).split(" (")[0]} · ${fmtDate(r.procurement_date)}`} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><CardTitle>Transaction</CardTitle></CardHeader>
            <CardContent>
              <DetailList items={[
                ["Buyer", one<{ name: string } | null>(r.buyer)?.name], ["Destination plant", one<{ name: string } | null>(r.plant)?.name ?? "Not set"],
                ["Procurement date", fmtDate(r.procurement_date)], ["Quantity", fmtKg(r.quantity_kg)], ["Price per kg", fmtInr(r.price_per_kg)],
                ["Total amount", <b key="t">{fmtInr(r.total_amount)}</b>], ["Amount paid", fmtInr(r.amount_paid)],
                ["Outstanding", fmtInr(Number(r.total_amount) - Number(r.amount_paid))], ["Payment reference", r.payment_reference],
                ["Grade", r.product_grade], ["Count per kg", r.count_per_kg], ["Lot reference", r.lot_reference],
                ["Vehicle", r.vehicle_number], ["Driver", [r.driver_name, r.driver_phone].filter(Boolean).join(" · ") || null],
                ["Pickup location", r.pickup_location], ["Recorded", fmtDateTime(r.created_at)],
                ...(r.cancellation_reason ? [["Cancellation reason", r.cancellation_reason] as [string, string]] : []),
              ]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Source (traceability)</CardTitle></CardHeader>
            <CardContent>
              <DetailList items={[
                ["Farmer", farmLinks ? <Link key="f" className="text-primary hover:underline" href={`/farmers/${farmer.id}`}>{farmer.full_name}</Link> : farmer.full_name],
                ["Farmer ID", farmer.code], ["Location", [farmer.village, farmer.mandal, farmer.district].filter(Boolean).join(", ")],
                ["Pond", `${pond.name} (${pond.code})`],
                ["Culture", farmLinks ? <Link key="c" className="text-primary hover:underline" href={`/cultures/${culture.id}`}>{culture.code}</Link> : culture.code],
                ["Stocked", fmtDate(culture.stocking_date)], ["Harvest", `${harvest.code} · ${fmtDate(harvest.harvest_date)}`],
                ["Harvest quantity", fmtKg(harvest.quantity_kg)],
              ]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Received at plant</CardTitle></CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-muted-foreground">{fmtKg(bal?.allocated_kg)} received into lots · {fmtKg(bal?.unallocated_kg)} not yet received</p>
              {lots?.length ? (
                <Table>
                  <THead><TR><TH>Lot</TH><TH>Received</TH><TH>Quantity</TH><TH>Status</TH></TR></THead>
                  <TBody>{lots.map((l) => { const lot = one<{ id: string; code: string; received_date: string; status: string }>(l.lot); return (
                    <TR key={lot.id}><TD><Link className="font-mono text-xs text-primary hover:underline" href={`/lots?focus=${lot.id}`}>{lot.code}</Link></TD><TD>{fmtDate(lot.received_date)}</TD><TD>{fmtKg(l.quantity_kg)}</TD><TD><StatusBadge status={lot.status} /></TD></TR>
                  ); })}</TBody>
                </Table>
              ) : <p className="text-sm text-muted-foreground">Not received at a processing plant yet.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Documents</CardTitle></CardHeader>
            <CardContent><Attachments entityType="procurement" entityId={r.id} path={`/procurements/${r.id}`} canUpload={canManage} /></CardContent>
          </Card>
        </div>
        {canManage && r.payment_status !== "cancelled" && (
          <div className="grid content-start gap-4">
            <Card>
              <CardHeader><CardTitle>Payment</CardTitle></CardHeader>
              <CardContent>
                <ActionForm action={updatePayment}>
                  <input type="hidden" name="id" value={r.id} />
                  <Field label="Total amount paid to date (₹)" hint={`Of ${fmtInr(r.total_amount)}. Status updates automatically.`}>
                    <Input type="number" name="amount_paid" step="0.01" min="0" max={r.total_amount} defaultValue={r.amount_paid} />
                  </Field>
                  <Field label="Payment reference"><Input name="payment_reference" defaultValue={r.payment_reference ?? ""} /></Field>
                  <SubmitButton size="sm" className="justify-self-start">Update payment</SubmitButton>
                </ActionForm>
              </CardContent>
            </Card>
            {!Number(bal?.allocated_kg) && (
              <Card>
                <CardHeader><CardTitle>Cancel procurement</CardTitle></CardHeader>
                <CardContent>
                  <ActionForm action={cancelProcurement} confirm="Cancel this procurement? This cannot be undone.">
                    <input type="hidden" name="id" value={r.id} />
                    <Field label="Reason"><Input name="cancellation_reason" required /></Field>
                    <SubmitButton size="sm" variant="destructive" className="justify-self-start">Cancel procurement</SubmitButton>
                  </ActionForm>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </>
  );
}
