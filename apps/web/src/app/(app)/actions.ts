"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { parseForm, uploadAttachments } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

const ENTITY = z.enum(["farmer", "farm", "pond", "culture", "harvest"]);
const back = (v: unknown) => (typeof v === "string" && v.startsWith("/") ? v : "/dashboard");

export async function uploadFilesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = parseForm(z.object({ entity_type: z.string().min(1), entity_id: z.uuid(), path: z.string().optional(), caption: z.string().optional() }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { paths, error } = await uploadAttachments(supabase, fd, "files", parsed.data.entity_type, parsed.data.entity_id, { caption: parsed.data.caption });
  if (error) return { error };
  if (!paths.length) return { error: "Choose at least one file" };
  revalidatePath(back(parsed.data.path));
  return { ok: true, message: `${paths.length} file(s) uploaded` };
}

export async function verifyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["verifier", "admin", "super_admin"]);
  const parsed = parseForm(z.object({
    entity: ENTITY, entity_id: z.uuid(),
    status: z.enum(["approved", "rejected", "correction_requested"]),
    remarks: z.string().trim().max(2000).optional(),
    gps_checked: z.preprocess((v) => v === "on", z.boolean()),
    path: z.string().optional(),
  }).refine((v) => v.status === "approved" || !!v.remarks, { message: "Remarks are required when rejecting or requesting corrections", path: ["remarks"] }), fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  const supabase = await createClient();
  const up = await uploadAttachments(supabase, fd, "evidence", d.entity, d.entity_id, { caption: `Verification evidence (${d.status})` });
  if (up.error) return { error: up.error };
  const { error } = await supabase.rpc("verify_record", {
    p_entity: d.entity, p_entity_id: d.entity_id, p_status: d.status, p_remarks: d.remarks ?? null,
    p_evidence_paths: up.paths, p_gps_checked: d.gps_checked,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(back(d.path));
  revalidatePath("/verifications");
  return { ok: true, message: d.status === "approved" ? "Record verified and locked." : "Decision recorded." };
}

export async function reopenAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["verifier", "admin", "super_admin"]);
  const parsed = parseForm(z.object({ entity: ENTITY, entity_id: z.uuid(), reason: z.string().trim().min(5, "Give a reason (5+ characters)"), path: z.string().optional() }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_verification", { p_entity: parsed.data.entity, p_entity_id: parsed.data.entity_id, p_reason: parsed.data.reason });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(back(parsed.data.path));
  return { ok: true, message: "Record reopened for correction. It must be re-verified." };
}

export async function resubmitAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = parseForm(z.object({ entity: ENTITY, entity_id: z.uuid(), path: z.string().optional() }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_for_verification", { p_entity: parsed.data.entity, p_entity_id: parsed.data.entity_id });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(back(parsed.data.path));
  return { ok: true, message: "Submitted for verification." };
}
