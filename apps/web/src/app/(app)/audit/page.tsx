import { PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Audit log" };

const TABLES = ["farmers", "farmer_sensitive", "farms", "ponds", "pond_tenures", "cultures", "culture_events", "harvests", "verifications", "procurements", "incoming_lots", "processing_batches", "packaging_runs", "packages", "profiles", "organizations", "platform_settings", "role_permissions", "user_permission_overrides"];

function diff(o: Record<string, unknown> | null, n: Record<string, unknown> | null) {
  if (!o || !n) return null;
  return Object.keys(n).filter((k) => k !== "updated_at" && JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .map((k) => `${k}: ${JSON.stringify(o[k])} → ${JSON.stringify(n[k])}`);
}

export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  await requirePermission("view_audit_log");
  const sp = await searchParams;
  const table = typeof sp.table === "string" ? sp.table : "";
  const record = typeof sp.record === "string" ? sp.record.trim() : "";
  const supabase = await createClient();
  let q = supabase.from("audit_log").select("*").order("id", { ascending: false }).limit(200);
  if (table) q = q.eq("table_name", table);
  if (/^[0-9a-f-]{36}$/i.test(record)) q = q.eq("record_id", record);
  const { data } = await q;
  const actors = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))];
  const { data: names } = actors.length ? await supabase.from("profile_directory").select("id, full_name").in("id", actors) : { data: [] };
  return (
    <>
      <PageHeader title="Audit log" description="Append-only history of every change to operational and configuration data. Latest 200 entries." />
      <form className="mb-4 flex flex-wrap gap-2">
        <Select name="table" defaultValue={table} className="w-56"><option value="">All tables</option>{TABLES.map((t) => <option key={t}>{t}</option>)}</Select>
        <Input name="record" defaultValue={record} placeholder="Record UUID" className="w-80" />
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
      </form>
      <Card>
        <Table>
          <THead><TR><TH>When</TH><TH>Who</TH><TH>Action</TH><TH>Table</TH><TH>Changes</TH></TR></THead>
          <TBody>
            {(data ?? []).map((r) => {
              const changes = diff(r.old_data, r.new_data);
              const nd = (r.new_data ?? r.old_data ?? {}) as Record<string, unknown>;
              return (
                <TR key={r.id}>
                  <TD className="whitespace-nowrap text-xs">{fmtDateTime(r.created_at)}</TD>
                  <TD className="text-xs">{names?.find((n) => n.id === r.actor_id)?.full_name ?? (r.actor_id ? r.actor_id.slice(0, 8) : "system")}
                    {r.actor_role && <span className="block text-muted-foreground">{ROLE_LABELS[r.actor_role as keyof typeof ROLE_LABELS]}</span>}</TD>
                  <TD><Badge variant={r.action === "DELETE" ? "destructive" : r.action === "INSERT" ? "success" : "default"}>{r.action}</Badge></TD>
                  <TD className="text-xs"><span className="font-mono">{r.table_name}</span><span className="block text-muted-foreground">{String(nd.code ?? r.record_id ?? "")}</span></TD>
                  <TD className="max-w-xl text-xs text-muted-foreground">
                    {changes ? (changes.length ? changes.slice(0, 6).map((c) => <span key={c} className="block truncate" title={c}>{c}</span>) : "No field changes") : r.action === "INSERT" ? "Created" : "Deleted"}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
