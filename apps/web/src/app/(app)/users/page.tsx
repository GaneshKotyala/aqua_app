import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth";
import { ALL_ROLES, ROLE_LABELS, SELF_REGISTER_ROLES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/utils";
import { inviteUser, setAccountStatus, updateUserRole } from "./actions";

export const metadata = { title: "Users & approvals" };

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  const session = await requirePermission("manage_users");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const role = typeof sp.role === "string" ? sp.role : "";
  const supabase = await createClient();
  let q = supabase.from("profiles").select("*, organization:organizations(name)").order("created_at", { ascending: false }).limit(500);
  if (status) q = q.eq("status", status);
  if (role) q = q.eq("role", role);
  const [{ data: users }, { data: orgs }] = await Promise.all([q, supabase.from("organizations").select("id, name, org_type").order("name")]);
  const manageAdmins = can(session, "manage_admins");
  const assignable = ALL_ROLES.filter((r) => (r !== "super_admin" || session.profile.role === "super_admin") && (r !== "admin" || manageAdmins));
  const pending = (users ?? []).filter((u) => u.status === "pending");
  return (
    <>
      <PageHeader title="Users & approvals" description="Farmers and field officers self-register and wait here for approval. Every other role is invited by an administrator." />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="grid content-start gap-4">
          <form className="flex flex-wrap gap-2">
            <Select name="status" defaultValue={status} className="w-44">
              <option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option>
              <option value="rejected">Rejected</option><option value="suspended">Suspended</option>
            </Select>
            <Select name="role" defaultValue={role} className="w-56">
              <option value="">All roles</option>{ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </Select>
            <button className={buttonVariants({ variant: "outline" })}>Filter</button>
            {pending.length > 0 && !status && <Link href="/users?status=pending" className={buttonVariants({ variant: "secondary" })}>{pending.length} pending</Link>}
          </form>
          {!users?.length ? <EmptyState title="No users match" /> : (
            <Card>
              <Table>
                <THead><TR><TH>User</TH><TH>Role</TH><TH>Organization</TH><TH>Status</TH><TH>Joined</TH><TH>Actions</TH></TR></THead>
                <TBody>
                  {users.map((u) => {
                    const self = u.id === session.profile.id;
                    const protectedRole = (u.role === "admin" || u.role === "super_admin") && !manageAdmins;
                    return (
                      <TR key={u.id}>
                        <TD><span className="font-medium">{u.full_name}</span><span className="block text-xs text-muted-foreground">{u.email}{u.phone && ` · ${u.phone}`}</span>
                          {SELF_REGISTER_ROLES.includes(u.role) && u.status === "pending" && u.district && <span className="block text-xs text-muted-foreground">District: {u.district}</span>}</TD>
                        <TD>{ROLE_LABELS[u.role as keyof typeof ROLE_LABELS]}</TD>
                        <TD>{(u.organization as { name: string } | null)?.name ?? "—"}</TD>
                        <TD><StatusBadge status={u.status} />{u.rejection_reason && <span className="block max-w-40 truncate text-xs text-muted-foreground" title={u.rejection_reason}>{u.rejection_reason}</span>}</TD>
                        <TD className="text-muted-foreground">{fmtDate(u.created_at)}</TD>
                        <TD>
                          {self || protectedRole ? <span className="text-xs text-muted-foreground">—</span> : (
                            <details>
                              <summary className="cursor-pointer text-sm text-primary">Manage</summary>
                              <div className="mt-2 grid w-72 gap-3">
                                {u.status !== "approved" && (
                                  <ActionForm action={setAccountStatus}>
                                    <input type="hidden" name="id" value={u.id} /><input type="hidden" name="status" value="approved" />
                                    <SubmitButton size="sm" variant="success">Approve</SubmitButton>
                                  </ActionForm>
                                )}
                                <ActionForm action={setAccountStatus} className="gap-2">
                                  <input type="hidden" name="id" value={u.id} />
                                  <div className="flex gap-2">
                                    <Select name="status" defaultValue={u.status === "approved" ? "suspended" : "rejected"} className="h-8 w-32">
                                      <option value="rejected">Reject</option><option value="suspended">Suspend</option>
                                    </Select>
                                    <Input name="reason" placeholder="Reason" className="h-8" required />
                                  </div>
                                  <SubmitButton size="sm" variant="outline">Save</SubmitButton>
                                </ActionForm>
                                <ActionForm action={updateUserRole} className="gap-2">
                                  <input type="hidden" name="id" value={u.id} />
                                  <Select name="role" defaultValue={u.role} className="h-8">{assignable.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select>
                                  <Select name="organization_id" defaultValue={u.organization_id ?? ""} className="h-8">
                                    <option value="">— No organization —</option>{(orgs ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                                  </Select>
                                  <SubmitButton size="sm" variant="outline">Change role</SubmitButton>
                                </ActionForm>
                              </div>
                            </details>
                          )}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </Card>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader><CardTitle>Invite a user</CardTitle><CardDescription>Creates an approved account and emails a link to set a password.</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={inviteUser} resetOnSuccess>
              <Field label="Full name" required><Input name="full_name" required /></Field>
              <Field label="Email" required><Input name="email" type="email" required /></Field>
              <Field label="Phone"><Input name="phone" /></Field>
              <Field label="Role" required>
                <Select name="role" defaultValue="buyer">{assignable.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select>
              </Field>
              <Field label="Organization" hint="Required for buyers, procurement staff and plant managers">
                <Select name="organization_id" defaultValue=""><option value="">— None —</option>{(orgs ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
              </Field>
              <SubmitButton className="justify-self-start">Send invitation</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
