import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createFarmer } from "../actions";
import { FarmerFields } from "../farmer-fields";

export const metadata = { title: "Register farmer" };

export default async function NewFarmerPage() {
  const session = await requireUser(["field_officer", "admin", "super_admin"]);
  const isStaff = session.profile.role !== "field_officer";
  const supabase = await createClient();
  const { data: officers } = isStaff
    ? await supabase.from("profile_directory").select("id, full_name").eq("role", "field_officer").eq("status", "approved").order("full_name")
    : { data: [] };
  return (
    <>
      <PageHeader title="Register farmer" crumbs={[{ href: "/farmers", label: "Farmers" }]}
        description="The farmer record stays pending until a verification officer reviews it." />
      <ActionForm action={createFarmer} className="max-w-3xl">
        <Card>
          <CardHeader><CardTitle>Farmer details</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <FarmerFields officers={officers ?? []} showOfficer={isStaff} />
            <Field label="Profile photograph"><Input type="file" name="photo" accept="image/*" capture="user" /></Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Verification documents</CardTitle>
            <CardDescription>
              Stored separately and visible only to authorized Super Admin users. You will not be able to view these after saving.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Field label="MPEDA enrolment no."><Input name="mpeda_enrolment_no" autoComplete="off" /></Field>
            <Field label="ID document type"><Input name="id_document_type" placeholder="e.g. Aadhaar (masked)" /></Field>
            <Field label="ID document file"><Input type="file" name="id_document" accept="image/*,application/pdf" /></Field>
          </CardContent>
        </Card>
        <SubmitButton className="justify-self-start" pendingText="Saving…">Register farmer</SubmitButton>
      </ActionForm>
    </>
  );
}
