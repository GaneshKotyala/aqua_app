import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { requestPasswordReset } from "../actions";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>We will email you a secure link to set a new password.</CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm action={requestPasswordReset}>
          <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" required /></Field>
          <SubmitButton className="w-full" pendingText="Sending…">Send reset link</SubmitButton>
          <Link href="/login" className="text-center text-sm text-primary hover:underline">Back to sign in</Link>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
