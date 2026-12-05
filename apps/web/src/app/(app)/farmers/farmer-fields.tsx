import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ANDHRA_DISTRICTS } from "@/lib/roles";

type F = Partial<Record<"full_name" | "mobile" | "email" | "address" | "village" | "mandal" | "district" | "state" | "pincode", string | null>>;

export function FarmerFields({ f = {}, officers, showOfficer }: { f?: F; officers?: { id: string; full_name: string }[]; showOfficer?: boolean }) {
  const v = (k: keyof F) => f[k] ?? undefined;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required><Input name="full_name" defaultValue={v("full_name")} required /></Field>
        <Field label="Mobile number" required><Input name="mobile" inputMode="tel" defaultValue={v("mobile")} placeholder="+91 98xxx xxxxx" required /></Field>
        <Field label="Email"><Input name="email" type="email" defaultValue={v("email")} /></Field>
        <Field label="PIN code"><Input name="pincode" inputMode="numeric" maxLength={6} defaultValue={v("pincode")} /></Field>
      </div>
      <Field label="Address"><Textarea name="address" rows={2} defaultValue={v("address")} /></Field>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Village"><Input name="village" defaultValue={v("village")} /></Field>
        <Field label="Mandal"><Input name="mandal" defaultValue={v("mandal")} /></Field>
        <Field label="District" required>
          <Select name="district" defaultValue={v("district") ?? ""} required>
            <option value="" disabled>Select…</option>
            {ANDHRA_DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </Select>
        </Field>
        <Field label="State"><Input name="state" defaultValue={v("state") ?? "Andhra Pradesh"} /></Field>
      </div>
      {showOfficer && officers && (
        <Field label="Assigned field officer">
          <Select name="assigned_field_officer_id" defaultValue="">
            <option value="">— Unassigned —</option>
            {officers.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
          </Select>
        </Field>
      )}
    </>
  );
}
