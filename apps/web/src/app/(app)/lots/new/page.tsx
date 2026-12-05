import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyState, PageHeader } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtKg, today } from "@/lib/utils";
import { createLot } from "../actions";

export const metadata = { title: "Receive lot" };

export default async function NewLotPage() {
  const session = await requireUser(["plant_manager", "admin", "super_admin"]);
  const supabase = await createClient();
  const isPlant = session.profile.role === "plant_manager";
  const [{ data: procs }, { data: bal }, { data: plants }] = await Promise.all([
    supabase.from("procurements").select("id, code, procurement_date, species, product_grade, quantity_kg, vehicle_number, destination_plant_org_id, farmer:farmers(full_name, district), buyer:organizations!procurements_buyer_org_id_fkey(name)")
      .neq("payment_status", "cancelled").order("procurement_date", { ascending: false }).limit(200),
    supabase.from("procurement_balances").select("procurement_id, unallocated_kg").gt("unallocated_kg", 0),
    isPlant ? Promise.resolve({ data: [] }) : supabase.from("organizations").select("id, name").eq("org_type", "processing_plant").eq("status", "approved"),
  ]);
  const open = (procs ?? []).map((p) => ({ ...p, open: Number(bal?.find((b) => b.procurement_id === p.id)?.unallocated_kg ?? 0) }))
    .filter((p) => p.open > 0 && (!isPlant || !p.destination_plant_org_id || p.destination_plant_org_id === session.profile.organization_id));
  if (!open.length) return (<><PageHeader title="Receive incoming lot" /><EmptyState title="No procurements are waiting to be received">Procurements destined for your plant appear here.</EmptyState></>);
  return (
    <>
      <PageHeader title="Receive incoming lot" crumbs={[{ href: "/lots", label: "Incoming lots" }]}
        description="Combine one or more procurements (e.g. one truck) into a lot, and record the arrival inspection." />
      <ActionForm action={createLot} className="max-w-5xl">
        <Card>
          <CardHeader><CardTitle>Procurements on this lot</CardTitle><CardDescription>Enter the quantity received from each procurement. Leave blank to exclude.</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <THead><TR><TH>Procurement</TH><TH>Farmer</TH><TH>Species · grade</TH><TH>Vehicle</TH><TH>Unreceived</TH><TH className="w-36">Receive (kg)</TH></TR></THead>
              <TBody>{open.map((p) => {
                const farmer = p.farmer as unknown as { full_name: string; district: string };
                return (
                  <TR key={p.id}>
                    <TD className="font-mono text-xs">{p.code}<span className="block font-sans text-muted-foreground">{fmtDate(p.procurement_date)}</span></TD>
                    <TD>{farmer?.full_name}<span className="block text-xs text-muted-foreground">{farmer?.district}</span></TD>
                    <TD>{speciesLabel(p.species).split(" (")[0]}{p.product_grade && ` · ${p.product_grade}`}</TD>
                    <TD>{p.vehicle_number ?? "—"}</TD>
                    <TD>{fmtKg(p.open)}</TD>
                    <TD><input type="hidden" name="src_id" value={p.id} /><Input name="src_qty" type="number" step="0.01" min="0" max={p.open} placeholder="0" /></TD>
                  </TR>
                );
              })}</TBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Arrival & quality inspection</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-4">
              {!isPlant && (
                <Field label="Processing plant" required>
                  <Select name="plant_org_id" required defaultValue="">{[<option key="" value="" disabled>Select…</option>, ...(plants ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)]}</Select>
                </Field>
              )}
              <Field label="Received date" required><Input type="date" name="received_date" defaultValue={today()} max={today()} required /></Field>
              <Field label="Received weight (kg)" required><Input type="number" name="received_kg" step="0.01" min="0.01" required /></Field>
              <Field label="Rejected at intake (kg)"><Input type="number" name="rejected_kg" step="0.01" min="0" defaultValue="0" /></Field>
              <Field label="Core temperature (°C)"><Input type="number" name="insp.temperature_c" step="0.1" /></Field>
              <Field label="Freshness"><Select name="insp.freshness" defaultValue="good"><option>excellent</option><option>good</option><option>fair</option><option>poor</option></Select></Field>
              <Field label="Antibiotic screen"><Select name="insp.antibiotic_screen" defaultValue=""><option value="">Not tested</option><option>negative</option><option>positive</option></Select></Field>
              <Field label="Sulphite"><Select name="insp.sulphite" defaultValue=""><option value="">Not tested</option><option>absent</option><option>present</option></Select></Field>
              <Field label="Appearance"><Input name="insp.appearance" /></Field>
              <Field label="Odour"><Input name="insp.odour" /></Field>
            </div>
            <Field label="Inspection remarks"><Textarea name="inspection_remarks" rows={2} /></Field>
            <p className="text-xs text-muted-foreground">Acceptance status is set automatically: accepted, partially accepted (some rejected) or rejected (all rejected).</p>
          </CardContent>
        </Card>
        <SubmitButton className="justify-self-start">Create lot</SubmitButton>
      </ActionForm>
    </>
  );
}
