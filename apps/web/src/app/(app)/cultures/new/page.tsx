import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyState, PageHeader } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { can, requireUser } from "@/lib/auth";
import { SPECIES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/utils";
import { createCulture } from "../actions";

export const metadata = { title: "New culture" };

export default async function NewCulturePage({ searchParams }: PageProps<"/cultures/new">) {
  const session = await requireUser(["field_officer", "admin", "super_admin"]);
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("ponds").select("id, code, name, verification_status, farmer:farmers(id, full_name), cultures(status)").neq("verification_status", "rejected").order("name");
  if (typeof sp.farmer === "string") q = q.eq("farmer_id", sp.farmer);
  const { data: ponds } = await q;
  const preselect = typeof sp.pond === "string" ? sp.pond : "";
  const mayOverlap = can(session, "approve_culture_overlap");
  if (!ponds?.length) return (<><PageHeader title="New culture" /><EmptyState title="No ponds available">Register a pond for the farmer first.</EmptyState></>);
  return (
    <>
      <PageHeader title="Register a cultivation cycle" crumbs={[{ href: "/cultures", label: "Cultures" }]}
        description="A unique Culture ID is generated. One pond can have only one in-progress culture at a time." />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          <ActionForm action={createCulture}>
            <Field label="Pond" required>
              <Select name="pond_id" defaultValue={preselect} required>
                <option value="" disabled>Select pond…</option>
                {ponds.map((p) => {
                  const busy = (p.cultures as { status: string }[]).some((c) => ["planned", "active", "harvesting"].includes(c.status));
                  const farmer = p.farmer as unknown as { full_name: string };
                  return <option key={p.id} value={p.id}>{farmer?.full_name} — {p.name} ({p.code}){busy ? " · has active culture" : ""}{p.verification_status !== "approved" ? " · unverified" : ""}</option>;
                })}
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Species" required>
                <Select name="species" defaultValue="vannamei">{SPECIES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
              </Field>
              <Field label="Culture type">
                <Select name="culture_type" defaultValue="semi_intensive">
                  <option value="extensive">Extensive</option><option value="semi_intensive">Semi-intensive</option>
                  <option value="intensive">Intensive</option><option value="super_intensive">Super-intensive / biofloc</option><option value="nursery">Nursery</option>
                </Select>
              </Field>
              <Field label="Seed supplier / hatchery"><Input name="seed_supplier" /></Field>
              <Field label="Hatchery code / batch"><Input name="seed_hatchery_code" /></Field>
              <Field label="Seed quantity (count)"><Input name="seed_quantity" type="number" min="1" /></Field>
              <Field label="Stocking density (per m²)"><Input name="stocking_density_per_m2" type="number" step="0.1" /></Field>
              <Field label="Stocking date" required><Input name="stocking_date" type="date" defaultValue={today()} required /></Field>
              <Field label="Expected harvest date"><Input name="expected_harvest_date" type="date" /></Field>
            </div>
            {mayOverlap && (
              <Field label="Overlap exception reason" hint="Only fill this to authorize a second in-progress culture in the same pond (e.g. nursery + grow-out). Recorded against your name.">
                <Input name="overlap_exception_reason" />
              </Field>
            )}
            <Field label="Initial photographs"><Input type="file" name="photos" multiple accept="image/*" /></Field>
            <SubmitButton className="justify-self-start">Create culture</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
