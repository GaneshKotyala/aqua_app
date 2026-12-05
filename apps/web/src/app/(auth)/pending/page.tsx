import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { signOut } from "../actions";

export const metadata = { title: "Account pending" };

export default async function PendingPage({ searchParams }: PageProps<"/pending">) {
  const sp = await searchParams;
  const session = await getSession();
  if (session?.profile.status === "approved") redirect("/dashboard");
  const rejected = session?.profile.status === "rejected" || session?.profile.status === "suspended";
  return (
    <Card>
      <CardContent className="grid gap-4 p-6 text-center">
        {rejected ? <XCircle className="mx-auto size-10 text-destructive" /> : <Clock className="mx-auto size-10 text-warning" />}
        <h1 className="text-xl font-semibold">
          {rejected ? "Account not approved" : sp.registered ? "Registration submitted" : "Awaiting approval"}
        </h1>
        {session ? (
          <p className="text-sm text-muted-foreground">
            {session.profile.full_name}, your <b>{ROLE_LABELS[session.profile.role]}</b> account is{" "}
            <b>{session.profile.status}</b>.
            {rejected && session.profile.rejection_reason && <><br />Reason: {session.profile.rejection_reason}</>}
            {!rejected && " An administrator will review it shortly. You can sign in again once it is approved."}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Check your email to confirm your address if asked. An administrator will review your registration,
            and you can sign in once it is approved.
          </p>
        )}
        {session ? (
          <form action={signOut}><Button variant="outline" className="w-full">Sign out</Button></form>
        ) : (
          <Link href="/login" className="text-sm text-primary hover:underline">Go to sign in</Link>
        )}
      </CardContent>
    </Card>
  );
}
