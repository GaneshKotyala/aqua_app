import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { reopenAction, resubmitAction, verifyAction } from "@/app/(app)/actions";
import type { Session } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/utils";

type Entity = "farmer" | "farm" | "pond" | "culture" | "harvest";

export async function VerificationPanel({
  session, entity, entityId, status, path, canEdit, title = "Verification",
}: { session: Session; entity: Entity; entityId: string; status: string; path: string; canEdit: boolean; title?: string }) {
  const supabase = await createClient();
  const { data } = await supabase.from("verifications")
    .select("id, revision, status, remarks, verified_at, gps_checked, evidence_paths, verifier:profile_directory!verifications_verifier_id_fkey(full_name)")
    .eq("entity_type", entity).eq("entity_id", entityId).order("revision", { ascending: false });
  // profile_directory is a view: fall back to a separate name lookup if the embed is unavailable
  let history = (data ?? []) as unknown as { id: string; revision: number; status: string; remarks: string | null; verified_at: string; gps_checked: boolean | null; evidence_paths: string[]; verifier?: { full_name: string } | null; verifier_id?: string }[];
  if (!data) {
    const { data: plain } = await supabase.from("verifications").select("*").eq("entity_type", entity).eq("entity_id", entityId).order("revision", { ascending: false });
    const ids = [...new Set((plain ?? []).map((v) => v.verifier_id))];
    const { data: names } = ids.length ? await supabase.from("profile_directory").select("id, full_name").in("id", ids) : { data: [] };
    history = (plain ?? []).map((v) => ({ ...v, verifier: (names ?? []).find((n) => n.id === v.verifier_id) ?? null }));
  }
  const role = session.profile.role;
  const isVerifier = role === "verifier" || role === "admin" || role === "super_admin";

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <StatusBadge status={status} />
      </CardHeader>
      <CardContent className="grid gap-4">
        {status === "approved" && (
          <p className="text-sm text-muted-foreground">This record is verified and locked. Changes require reopening it, which creates a new revision.</p>
        )}
        {isVerifier && status !== "approved" && (
          <ActionForm action={verifyAction} className="rounded-lg border bg-muted/30 p-3">
            <input type="hidden" name="entity" value={entity} />
            <input type="hidden" name="entity_id" value={entityId} />
            <input type="hidden" name="path" value={path} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Decision">
                <Select name="status" defaultValue="approved">
                  <option value="approved">Approve</option>
                  <option value="correction_requested">Request corrections</option>
                  <option value="rejected">Reject</option>
                </Select>
              </Field>
              <Field label="Supporting evidence"><Input type="file" name="evidence" multiple accept="image/*,application/pdf" /></Field>
            </div>
            <Field label="Remarks" hint="Required for rejection or correction requests"><Textarea name="remarks" rows={2} /></Field>
            {(entity === "pond" || entity === "farm") && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="gps_checked" /> GPS coordinates checked on site / on map</label>
            )}
            <SubmitButton size="sm" className="justify-self-start">Record decision</SubmitButton>
          </ActionForm>
        )}
        {isVerifier && status === "approved" && (
          <ActionForm action={reopenAction} className="rounded-lg border p-3" confirm="Reopen this verified record? It will need to be verified again.">
            <input type="hidden" name="entity" value={entity} />
            <input type="hidden" name="entity_id" value={entityId} />
            <input type="hidden" name="path" value={path} />
            <Field label="Reopen for correction"><Input name="reason" placeholder="Reason (kept in history)" /></Field>
            <SubmitButton size="sm" variant="outline" className="justify-self-start">Reopen</SubmitButton>
          </ActionForm>
        )}
        {canEdit && (status === "correction_requested" || status === "rejected") && (
          <ActionForm action={resubmitAction}>
            <input type="hidden" name="entity" value={entity} />
            <input type="hidden" name="entity_id" value={entityId} />
            <input type="hidden" name="path" value={path} />
            <SubmitButton size="sm" className="justify-self-start">Resubmit for verification</SubmitButton>
          </ActionForm>
        )}
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">History</p>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No verification decisions yet.</p>
          ) : (
            <ol className="grid gap-2">
              {history.map((v) => (
                <li key={v.id} className="rounded-md border px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">Rev {v.revision}</span>
                    <StatusBadge status={v.status} />
                    <span className="text-muted-foreground">by {v.verifier?.full_name ?? "—"} · {fmtDateTime(v.verified_at)}</span>
                    {v.gps_checked && <span className="text-xs text-success">GPS checked</span>}
                  </div>
                  {v.remarks && <p className="mt-1 text-muted-foreground">{v.remarks}</p>}
                  {v.evidence_paths?.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{v.evidence_paths.length} evidence file(s)</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
