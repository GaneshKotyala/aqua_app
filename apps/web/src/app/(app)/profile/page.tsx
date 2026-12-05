import { ActionForm, SubmitButton } from "@/components/action-form";
import { DetailList, PageHeader } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { updatePassword } from "@/app/(auth)/actions";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { updateProfile } from "./actions";

export const metadata = { title: "My profile" };

export default async function ProfilePage() {
  const { profile, permissions } = await requireUser();
  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Account</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <DetailList cols={2} items={[["User ID", profile.code], ["Role", ROLE_LABELS[profile.role]], ["Email", profile.email], ["Organization", profile.organization?.name ?? "—"]]} />
            <ActionForm action={updateProfile}>
              <Field label="Full name"><Input name="full_name" defaultValue={profile.full_name} required /></Field>
              <Field label="Phone"><Input name="phone" defaultValue={profile.phone ?? ""} /></Field>
              <SubmitButton size="sm" className="justify-self-start">Save</SubmitButton>
            </ActionForm>
            <p className="text-xs text-muted-foreground">Permissions: {permissions.join(", ") || "role defaults only"}</p>
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={updatePassword}>
              <Field label="New password" hint="10+ characters, letters and numbers"><Input type="password" name="password" autoComplete="new-password" required /></Field>
              <Field label="Confirm"><Input type="password" name="confirm" autoComplete="new-password" required /></Field>
              <SubmitButton size="sm" className="justify-self-start">Update password</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
