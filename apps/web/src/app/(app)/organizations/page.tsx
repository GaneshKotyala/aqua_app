import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { can, requireUser } from "@/lib/auth";
import { ORG_TYPES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, humanize } from "@/lib/utils";
import { createOrganization, setOrganizationStatus } from "./actions";

export const metadata = { title: "Organizations" };

export default async function OrganizationsPage() {
  const session = await requireUser(["super_admin", "admin"]);
  const supabase = await createClient();
  const [{ data: orgs }, { data: members }] = await Promise.all([
    supabase.from("organizations").select("*").order("created_at", { ascending: false }),
    supabase.from("profile_directory").select("organization_id").not("organization_id", "is", null),
  ]);
  const approver = can(session, "manage_organizations");
  return (
    <>
      <PageHeader title="Organizations" description="Buyers, exporters, processing plants, procurement companies and field agencies." />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card>
          <Table>
            <THead><TR><TH>Organization</TH><TH>Type</TH><TH>Location</TH><TH>Contact</TH><TH>Users</TH><TH>Status</TH>{approver && <TH />}</TR></THead>
            <TBody>
              {(orgs ?? []).map((o) => (
                <TR key={o.id}>
                  <TD><span className="font-medium">{o.name}</span><span className="block font-mono text-xs text-muted-foreground">{o.code} · {fmtDate(o.created_at)}</span></TD>
                  <TD>{humanize(o.org_type)}</TD>
                  <TD>{[o.district, o.state].filter(Boolean).join(", ")}</TD>
                  <TD className="text-xs">{o.contact_name}<span className="block text-muted-foreground">{o.contact_email}</span></TD>
                  <TD>{(members ?? []).filter((m) => m.organization_id === o.id).length}</TD>
                  <TD><StatusBadge status={o.status} /></TD>
                  {approver && (
                    <TD>
                      {o.org_type !== "platform" && (
                        <ActionForm action={setOrganizationStatus} className="flex flex-row gap-1">
                          <input type="hidden" name="id" value={o.id} />
                          <Select name="status" defaultValue={o.status === "approved" ? "suspended" : "approved"} className="h-8 w-28">
                            <option value="approved">Approve</option><option value="rejected">Reject</option><option value="suspended">Suspend</option>
                          </Select>
                          <SubmitButton size="sm" variant="outline">Set</SubmitButton>
                        </ActionForm>
                      )}
                    </TD>
                  )}
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>Add organization</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={createOrganization} resetOnSuccess>
              <Field label="Name" required><Input name="name" required /></Field>
              <Field label="Type" required>
                <Select name="org_type" defaultValue="exporter">{ORG_TYPES.filter((t) => t !== "platform").map((t) => <option key={t} value={t}>{humanize(t)}</option>)}</Select>
              </Field>
              <Field label="Contact person"><Input name="contact_name" /></Field>
              <Field label="Contact email"><Input name="contact_email" type="email" /></Field>
              <Field label="Contact phone"><Input name="contact_phone" /></Field>
              <Field label="District"><Input name="district" /></Field>
              <Field label="GSTIN"><Input name="gst_number" /></Field>
              <SubmitButton className="justify-self-start">Create</SubmitButton>
              {!approver && <p className="text-xs text-muted-foreground">New organizations stay pending until a Super Admin approves them.</p>}
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
