"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { parseForm, uploadAttachments } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { procurementSchema } from "@/lib/validation";
import { dbErrorMessage } from "@/lib/utils";

const PLACEHOLDER = "00000000-0000-0000-0000-000000000000";

export async function createProcurement(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser(["buyer", "procurement_staff", "admin", "super_admin"]);
  const parsed = parseForm(procurementSchema, fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  const staff = session.profile.role === "admin" || session.profile.role === "super_admin";
  const buyer_org_id = staff ? d.buyer_org_id : session.profile.organization_id;
  if (!buyer_org_id) return { error: staff ? "Select the buying organization" : "Your account is not linked to an organization." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("procurements").insert({
    ...d, buyer_org_id, amount_paid: d.amount_paid ?? 0,
    // lineage fields are derived from the harvest by the database and cannot be supplied by the client
    culture_id: PLACEHOLDER, pond_id: PLACEHOLDER, farmer_id: PLACEHOLDER, species: "pending",
  }).select("id").single();
  if (error) return { error: dbErrorMessage(error) };
  const up = await uploadAttachments(supabase, fd, "documents", "procurement", data.id, { kind: "document", caption: "Transaction document" });
  if (up.error) return { error: `Procurement saved, but upload failed: ${up.error}` };
  revalidatePath("/procurements");
  redirect(`/procurements/${data.id}`);
}

export async function updatePayment(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["buyer", "procurement_staff", "admin", "super_admin"]);
  const parsed = parseForm(z.object({
    id: z.uuid(), amount_paid: z.coerce.number().min(0), payment_reference: z.string().trim().max(120).optional(),
  }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error, count } = await supabase.from("procurements")
    .update({ amount_paid: parsed.data.amount_paid, payment_reference: parsed.data.payment_reference ?? null }, { count: "exact" })
    .eq("id", parsed.data.id);
  if (error) return { error: dbErrorMessage(error) };
  if (!count) return { error: "You cannot update this procurement." };
  revalidatePath(`/procurements/${parsed.data.id}`);
  return { ok: true, message: "Payment updated." };
}

export async function cancelProcurement(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["buyer", "procurement_staff", "admin", "super_admin"]);
  const parsed = parseForm(z.object({ id: z.uuid(), cancellation_reason: z.string().trim().min(5, "Give a reason for cancelling") }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error, count } = await supabase.from("procurements")
    .update({ payment_status: "cancelled", cancellation_reason: parsed.data.cancellation_reason }, { count: "exact" })
    .eq("id", parsed.data.id);
  if (error) return { error: dbErrorMessage(error) };
  if (!count) return { error: "You cannot cancel this procurement." };
  revalidatePath(`/procurements/${parsed.data.id}`);
  return { ok: true, message: "Procurement cancelled. The quantity is available again on the harvest." };
}
