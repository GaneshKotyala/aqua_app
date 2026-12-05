import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/utils";
import { savePricing, savePublicTrace } from "./actions";

export const metadata = { title: "Platform settings" };

export default async function SettingsPage() {
  await requirePermission("manage_settings");
  const supabase = await createClient();
  const { data } = await supabase.from("platform_settings").select("*");
  const get = (k: string) => data?.find((s) => s.key === k);
  const pt = (get("public_trace")?.value ?? {}) as Record<string, boolean>;
  const pr = (get("pricing")?.value ?? {}) as Record<string, string | number>;
  const toggles: [string, string, string][] = [
    ["show_mandal", "Show mandal", "District and state are always shown."],
    ["show_village", "Show village", "More precise origin; off by default for farmer privacy."],
    ["show_pond_code", "Show pond ID", "Shows the Aqua Origin pond code (not GPS)."],
    ["show_farmer_first_name", "Show farmer first name", "Only the first name. Phone numbers, addresses and GPS are never shown."],
  ];
  return (
    <>
      <PageHeader title="Platform settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Public QR page visibility</CardTitle><CardDescription>Last changed {fmtDateTime(get("public_trace")?.updated_at)}</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={savePublicTrace}>
              {toggles.map(([k, label, hint]) => (
                <label key={k} className="flex items-start gap-3 rounded-md border p-3">
                  <input type="checkbox" name={k} defaultChecked={Boolean(pt[k])} className="mt-0.5 size-4" />
                  <span><span className="text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                </label>
              ))}
              <SubmitButton className="justify-self-start">Save</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Subscription / transaction pricing</CardTitle><CardDescription>Configuration only; billing integration is not connected.</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={savePricing}>
              <Field label="Pricing model">
                <Select name="model" defaultValue={String(pr.model ?? "per_transaction")}>
                  <option value="per_transaction">Per transaction</option><option value="subscription">Subscription</option><option value="hybrid">Hybrid</option>
                </Select>
              </Field>
              <Field label="Fee per procurement (₹)"><Input type="number" step="0.01" min="0" name="per_procurement_fee" defaultValue={pr.per_procurement_fee} /></Field>
              <Field label="Fee per QR package (₹)"><Input type="number" step="0.01" min="0" name="per_package_fee" defaultValue={pr.per_package_fee} /></Field>
              <Field label="Monthly subscription (₹)"><Input type="number" step="0.01" min="0" name="subscription_monthly" defaultValue={pr.subscription_monthly} /></Field>
              <SubmitButton className="justify-self-start">Save</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
