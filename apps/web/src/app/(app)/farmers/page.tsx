import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Farmers" };

export default async function FarmersPage({ searchParams }: PageProps<"/farmers">) {
  const session = await requireUser(["super_admin", "admin", "field_officer", "verifier"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const supabase = await createClient();
  let query = supabase.from("farmers")
    .select("id, code, full_name, mobile, village, mandal, district, verification_status, created_at, ponds(count)")
    .order("created_at", { ascending: false }).limit(200);
  if (q) query = query.or(`full_name.ilike.%${q.replace(/[%,()]/g, "")}%,code.ilike.%${q.replace(/[%,()]/g, "")}%,village.ilike.%${q.replace(/[%,()]/g, "")}%`);
  if (status) query = query.eq("verification_status", status);
  const { data: farmers } = await query;
  const canAdd = ["field_officer", "admin", "super_admin"].includes(session.profile.role);

  return (
    <>
      <PageHeader
        title="Farmers"
        description={session.profile.role === "field_officer" ? "Farmers assigned to you or registered by you." : "Registered farmers across the platform."}
        actions={canAdd && <Link href="/farmers/new" className={buttonVariants()}><Plus /> Register farmer</Link>}
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Name, code or village" className="pl-8" />
        </div>
        <Select name="status" defaultValue={status} className="w-48">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Verified</option>
          <option value="correction_requested">Correction requested</option>
          <option value="rejected">Rejected</option>
        </Select>
        <button className={buttonVariants({ variant: "outline" })}>Filter</button>
      </form>
      {!farmers?.length ? (
        <EmptyState title="No farmers found">{canAdd && "Register the first farmer to get started."}</EmptyState>
      ) : (
        <Card>
          <Table>
            <THead><TR><TH>Farmer ID</TH><TH>Name</TH><TH>Mobile</TH><TH>Location</TH><TH>Ponds</TH><TH>Status</TH><TH>Registered</TH></TR></THead>
            <TBody>
              {farmers.map((f) => (
                <TR key={f.id}>
                  <TD className="font-mono text-xs"><Link className="text-primary hover:underline" href={`/farmers/${f.id}`}>{f.code}</Link></TD>
                  <TD className="font-medium"><Link href={`/farmers/${f.id}`}>{f.full_name}</Link></TD>
                  <TD>{f.mobile}</TD>
                  <TD className="text-muted-foreground">{[f.village, f.mandal, f.district].filter(Boolean).join(", ")}</TD>
                  <TD>{(f.ponds as unknown as { count: number }[])?.[0]?.count ?? 0}</TD>
                  <TD><StatusBadge status={f.verification_status} /></TD>
                  <TD className="text-muted-foreground">{fmtDate(f.created_at)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
