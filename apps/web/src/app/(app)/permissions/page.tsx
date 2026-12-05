import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth";
import { ALL_ROLES, ROLE_LABELS } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { saveRolePermissions, setUserOverride } from "./actions";

export const metadata = { title: "Permissions" };

export default async function PermissionsPage() {
  await requirePermission("manage_permissions");
  const supabase = await createClient();
  const [{ data: perms }, { data: rp }, { data: overrides }, { data: users }] = await Promise.all([
    supabase.from("permissions").select("*").order("key"),
    supabase.from("role_permissions").select("*"),
    supabase.from("user_permission_overrides").select("*"),
    supabase.from("profiles").select("id, full_name, role").eq("status", "approved").neq("role", "super_admin").order("full_name"),
  ]);
  const has = (role: string, key: string) => (rp ?? []).some((r) => r.role === role && r.permission_key === key);
  const roles = ALL_ROLES.filter((r) => r !== "super_admin");
  return (
    <>
      <PageHeader title="Permissions" description="Super Admin always has every permission. Sensitive data (MPEDA numbers, ID documents) is controlled by “view_sensitive”." />
      <div className="grid gap-4">
        <Card>
          <CardHeader><CardTitle>Role defaults</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={saveRolePermissions}>
              <Table>
                <THead><TR><TH>Permission</TH>{roles.map((r) => <TH key={r} className="text-center normal-case">{ROLE_LABELS[r]}</TH>)}</TR></THead>
                <TBody>
                  {(perms ?? []).map((p) => (
                    <TR key={p.key}>
                      <TD><span className="font-mono text-xs">{p.key}</span><span className="block text-xs text-muted-foreground">{p.description}</span></TD>
                      {roles.map((r) => (
                        <TD key={r} className="text-center"><input type="checkbox" name="grant" value={`${r}:${p.key}`} defaultChecked={has(r, p.key)} className="size-4 accent-[var(--primary)]" /></TD>
                      ))}
                    </TR>
                  ))}
                </TBody>
              </Table>
              <SubmitButton className="justify-self-start">Save role permissions</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>User override</CardTitle><CardDescription>Grant or deny one permission for one person, e.g. let a specific Admin see MPEDA numbers.</CardDescription></CardHeader>
            <CardContent>
              <ActionForm action={setUserOverride}>
                <Field label="User"><Select name="user_id" required>{(users ?? []).map((u) => <option key={u.id} value={u.id}>{u.full_name} — {ROLE_LABELS[u.role as keyof typeof ROLE_LABELS]}</option>)}</Select></Field>
                <Field label="Permission"><Select name="permission_key">{(perms ?? []).map((p) => <option key={p.key}>{p.key}</option>)}</Select></Field>
                <Field label="Setting"><Select name="mode" defaultValue="grant"><option value="grant">Grant</option><option value="deny">Deny</option><option value="default">Use role default</option></Select></Field>
                <SubmitButton className="justify-self-start">Save override</SubmitButton>
              </ActionForm>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Active overrides</CardTitle></CardHeader>
            <CardContent>
              {!overrides?.length ? <p className="text-sm text-muted-foreground">None.</p> : (
                <ul className="grid gap-2 text-sm">
                  {overrides.map((o) => (
                    <li key={`${o.user_id}${o.permission_key}`} className="flex items-center justify-between rounded-md border px-3 py-2">
                      <span>{users?.find((u) => u.id === o.user_id)?.full_name ?? o.user_id} · <span className="font-mono text-xs">{o.permission_key}</span></span>
                      <Badge variant={o.granted ? "success" : "destructive"}>{o.granted ? "granted" : "denied"}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
