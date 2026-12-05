import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { ANDHRA_DISTRICTS } from "@/lib/roles";
import { register } from "../actions";

export const metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create an account</CardTitle>
        <CardDescription>
          Farmers and field officers can register here. Your account stays pending until an administrator
          approves it. Buyers, exporters and processing plants are onboarded by Aqua Origin administrators.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm action={register}>
          <Field label="I am a" htmlFor="requested_role" required>
            <Select id="requested_role" name="requested_role" defaultValue="farmer">
              <option value="farmer">Farmer</option>
              <option value="field_officer">Field Officer</option>
            </Select>
          </Field>
          <Field label="Full name" htmlFor="full_name" required><Input id="full_name" name="full_name" required /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mobile number" htmlFor="phone" required><Input id="phone" name="phone" inputMode="tel" placeholder="+91 98xxx xxxxx" required /></Field>
            <Field label="District" htmlFor="district" required>
              <Select id="district" name="district" required defaultValue="">
                <option value="" disabled>Select…</option>
                {ANDHRA_DISTRICTS.map((d) => <option key={d}>{d}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Email" htmlFor="email" required><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password" htmlFor="password" required hint="10+ characters, letters and numbers">
              <Input id="password" name="password" type="password" autoComplete="new-password" required />
            </Field>
            <Field label="Confirm password" htmlFor="confirm" required>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
            </Field>
          </div>
          <SubmitButton className="w-full" pendingText="Submitting…">Submit registration</SubmitButton>
          <p className="text-center text-sm text-muted-foreground">
            Already registered? <Link href="/login" className="text-primary hover:underline">Sign in</Link>
          </p>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
