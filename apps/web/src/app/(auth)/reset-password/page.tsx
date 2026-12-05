import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { updatePassword } from "../actions";

export const metadata = { title: "Set new password" };

export default async function ResetPasswordPage() {
  if (!(await getSession())) redirect("/forgot-password");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Set a new password</CardTitle>
        <CardDescription>Choose a strong password you do not use elsewhere.</CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm action={updatePassword}>
          <Field label="New password" htmlFor="password" hint="10+ characters, letters and numbers">
            <Input id="password" name="password" type="password" autoComplete="new-password" required />
          </Field>
          <Field label="Confirm password" htmlFor="confirm"><Input id="confirm" name="confirm" type="password" autoComplete="new-password" required /></Field>
          <SubmitButton className="w-full">Update password</SubmitButton>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
