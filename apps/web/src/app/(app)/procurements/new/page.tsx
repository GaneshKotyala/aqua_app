import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyState, PageHeader } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/utils";
import { createProcurement } from "../actions";
import { AmountPreview } from "../amount-preview";

export const metadata = { title: "New procurement" };

type H = { harvest_id: string; harvest_code: string; harvest_date: string; species: string; available_kg: number; farmer_name: string; farmer_code: string; pond_code: string; district: string; size_grade: string | null; count_per_kg: number | null };

export default async function NewProcurementPage({ searchParams }: PageProps<"/procurements/new">) {
  const session = await requireUser(["buyer", "procurement_staff", "admin", "super_admin"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const staff = session.profile.role === "admin" || session.profile.role === "super_admin";
  const [{ data: hv }, { data: orgs }] = await Promise.all([
    supabase.rpc("available_harvests"),
    supabase.from("organizations").select("id, name, org_type").eq("status", "approved").order("name"),
  ]);
  const harvests = (hv ?? []) as H[];
  const plants = (orgs ?? []).filter((o) => o.org_type === "processing_plant");
  const buyers = (orgs ?? []).filter((o) => ["buyer", "exporter", "procurement_company"].includes(o.org_type));
  if (!harvests.length) return (<><PageHeader title="New procurement" /><EmptyState title="No verified harvest stock is available" /></>);
  const pre = typeof sp.harvest === "string" ? sp.harvest : "";
  return (
    <>
      <PageHeader title="Record procurement" crumbs={[{ href: "/procurements", label: "Procurements" }]}
        description="Only verified harvests can be procured. The farmer, pond and culture are taken from the harvest automatically." />
      <Card className="max-w-4xl">
        <CardContent className="pt-5">
          <ActionForm action={createProcurement} id="procurement-form">
            <Field label="Source harvest" required>
              <Select name="harvest_id" defaultValue={pre} required>
                <option value="" disabled>Select a verified harvest…</option>
                {harvests.map((h) => (
                  <option key={h.harvest_id} value={h.harvest_id}>
                    {h.harvest_code} · {h.farmer_name} ({h.farmer_code}) · {h.pond_code} · {speciesLabel(h.species).split(" (")[0]} · {Number(h.available_kg).toLocaleString("en-IN")} kg available
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              {staff && (
                <Field label="Buying organization" required>
                  <Select name="buyer_org_id" defaultValue="" required>
                    <option value="" disabled>Select…</option>
                    {buyers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </Select>
                </Field>
              )}
              <Field label="Destination processing plant">
                <Select name="destination_plant_org_id" defaultValue="">
                  <option value="">— Not decided —</option>
                  {plants.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </Select>
              </Field>
              <Field label="Procurement date" required><Input type="date" name="procurement_date" defaultValue={today()} max={today()} required /></Field>
              <Field label="Quantity purchased (kg)" required><Input type="number" name="quantity_kg" step="0.01" min="0.01" required /></Field>
              <Field label="Price per kg (₹)" required><Input type="number" name="price_per_kg" step="0.01" min="0" required /></Field>
              <Field label="Product grade"><Input name="product_grade" placeholder="A / B / 40 count" /></Field>
              <Field label="Count per kg"><Input type="number" name="count_per_kg" min="1" /></Field>
              <Field label="Vehicle registration no."><Input name="vehicle_number" placeholder="AP 37 TB 4521" className="uppercase" /></Field>
              <Field label="Batch / lot reference"><Input name="lot_reference" /></Field>
              <Field label="Driver name"><Input name="driver_name" /></Field>
              <Field label="Driver phone"><Input name="driver_phone" inputMode="tel" /></Field>
              <Field label="Pickup location"><Input name="pickup_location" /></Field>
              <Field label="Amount paid now (₹)"><Input type="number" name="amount_paid" step="0.01" min="0" defaultValue="0" /></Field>
              <Field label="Payment reference"><Input name="payment_reference" placeholder="UTR / cheque no." /></Field>
              <Field label="Transaction documents"><Input type="file" name="documents" multiple accept="image/*,application/pdf" /></Field>
            </div>
            <AmountPreview available={Object.fromEntries(harvests.map((h) => [h.harvest_id, Number(h.available_kg)]))} />
            <SubmitButton className="justify-self-start">Save procurement</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
