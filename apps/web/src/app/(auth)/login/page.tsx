import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { signIn } from "../actions";
import { DemoAccounts } from "./demo-accounts";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>Use the email and password for your Aqua Origin account.</CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm action={signIn}>
          <input type="hidden" name="next" value={next} />
          <Field label="Email" htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="username" required />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </Field>
          <div className="flex items-center justify-between text-sm">
            <Link href="/forgot-password" className="text-primary hover:underline">Forgot password?</Link>
            <Link href="/register" className="text-primary hover:underline">Create an account</Link>
          </div>
          <SubmitButton className="w-full" pendingText="Signing in…">Sign in</SubmitButton>
        </ActionForm>
        <DemoAccounts next={next} />
      </CardContent>
    </Card>
  );
}
