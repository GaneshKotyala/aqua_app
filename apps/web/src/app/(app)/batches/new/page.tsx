import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyState, PageHeader } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { PRODUCT_FORMS } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtKg, today } from "@/lib/utils";
import { createBatch } from "../../lots/actions";

export const metadata = { title: "New processing batch" };

export default async function NewBatchPage() {
  const session = await requireUser(["plant_manager", "admin", "super_admin"]);
  const isPlant = session.profile.role === "plant_manager";
  const supabase = await createClient();
  const [{ data: lots }, { data: bal }, { data: plants }] = await Promise.all([
    supabase.from("incoming_lots").select("id, code, received_date, accepted_kg, status, plant_org_id, plant:organizations(name), sources:incoming_lot_sources(procurement:procurements(species, farmer:farmers(full_name)))")
      .neq("status", "rejected").order("received_date"),
    supabase.from("lot_balances").select("lot_id, remaining_kg").gt("remaining_kg", 0),
    isPlant ? Promise.resolve({ data: [] }) : supabase.from("organizations").select("id, name").eq("org_type", "processing_plant").eq("status", "approved"),
  ]);
  const open = (lots ?? []).map((l) => ({ ...l, remaining: Number(bal?.find((b) => b.lot_id === l.id)?.remaining_kg ?? 0) })).filter((l) => l.remaining > 0);
  if (!open.length) return (<><PageHeader title="New processing batch" /><EmptyState title="No incoming lots with remaining stock" /></>);
  return (
    <>
      <PageHeader title="New processing batch" crumbs={[{ href: "/batches", label: "Processing" }]}
        description="Use part of a lot (split) or several lots of the same species (merge). Every source reference is kept permanently." />
      <ActionForm action={createBatch} className="max-w-5xl">
        <Card>
          <CardHeader><CardTitle>Input lots</CardTitle><CardDescription>Enter how many kilograms to take from each lot.</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <THead><TR><TH>Lot</TH><TH>Plant</TH><TH>Received</TH><TH>Species · farmers</TH><TH>Remaining</TH><TH className="w-36">Use (kg)</TH></TR></THead>
              <TBody>{open.map((l) => {
                const srcs = l.sources as unknown as { procurement: { species: string; farmer: { full_name: string } | null } }[];
                return (
                  <TR key={l.id}>
                    <TD className="font-mono text-xs">{l.code}</TD>
                    <TD>{(l.plant as unknown as { name: string })?.name}</TD>
                    <TD>{fmtDate(l.received_date)}</TD>
                    <TD className="text-xs">{[...new Set(srcs.map((s) => s.procurement.species))].join(", ")} · {[...new Set(srcs.map((s) => s.procurement.farmer?.full_name))].join(", ")}</TD>
                    <TD>{fmtKg(l.remaining)}</TD>
                    <TD><input type="hidden" name="src_id" value={l.id} /><Input name="src_qty" type="number" step="0.01" min="0" max={l.remaining} placeholder="0" /></TD>
                  </TR>
                );
              })}</TBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Processing</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            {!isPlant && (
              <Field label="Processing plant" required>
                <Select name="plant_org_id" defaultValue="" required>{[<option key="" value="" disabled>Select…</option>, ...(plants ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)]}</Select>
              </Field>
            )}
            <Field label="Product form" required>
              <Select name="product_form" defaultValue="pd_iqf">{PRODUCT_FORMS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</Select>
            </Field>
            <Field label="Processing method" required><Input name="processing_method" placeholder="Peeling + deveining, IQF" required /></Field>
            <Field label="Grading"><Input name="grading" placeholder="e.g. 31/40" /></Field>
            <Field label="Processing date"><Input type="date" name="processing_date" defaultValue={today()} max={today()} /></Field>
            <Field label="Operator / line"><Input name="operator_name" /></Field>
            <Field label="Activities" hint="Comma separated, e.g. washing, grading, glazing, freezing" className="sm:col-span-3"><Input name="activities" /></Field>
          </CardContent>
        </Card>
        <SubmitButton className="justify-self-start">Create batch</SubmitButton>
      </ActionForm>
    </>
  );
}
