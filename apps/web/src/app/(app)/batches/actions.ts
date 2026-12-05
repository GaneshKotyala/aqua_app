"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { parseForm, uploadAttachments } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

const PLANT = ["plant_manager", "admin", "super_admin"] as const;

export async function completeBatch(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...PLANT]);
  const parsed = parseForm(z.object({
    batch_id: z.uuid(), processed_weight_kg: z.coerce.number().positive("Processed weight must be positive"),
    rejected_kg: z.coerce.number().min(0).default(0), wastage_kg: z.coerce.number().min(0).default(0),
  }), fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_processing_batch", {
    p_batch_id: d.batch_id, p_processed_weight_kg: d.processed_weight_kg, p_rejected_kg: d.rejected_kg, p_wastage_kg: d.wastage_kg,
  });
  if (error) return { error: /check constraint/.test(error.message) ? "Processed + rejected + wastage cannot exceed the raw weight." : dbErrorMessage(error) };
  revalidatePath(`/batches/${d.batch_id}`);
  return { ok: true, message: "Processing completed. You can now create packages." };
}

export async function createPackagingRun(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...PLANT]);
  const parsed = parseForm(z.object({
    batch_id: z.uuid(), product_name: z.string().trim().min(3, "Product name is required").max(160),
    product_type: z.string().trim().min(1), net_weight_kg: z.coerce.number().positive(),
    package_count: z.coerce.number().int().min(1).max(5000, "Max 5000 packages per run"),
    packaging_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    storage_conditions: z.string().trim().max(300).optional(),
  }), fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  const supabase = await createClient();
  const img = await uploadAttachments(supabase, fd, "image", "batch", d.batch_id, { bucket: "public-media", isPublic: true, caption: "Product image" });
  if (img.error) return { error: img.error };
  const { error } = await supabase.rpc("create_packaging_run", {
    p_batch_id: d.batch_id, p_product_name: d.product_name, p_product_type: d.product_type, p_net_weight_kg: d.net_weight_kg,
    p_package_count: d.package_count, p_packaging_date: d.packaging_date, p_expiry_date: d.expiry_date ?? null,
    p_storage_conditions: d.storage_conditions ?? null, p_public_image_path: img.paths[0] ?? null,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(`/batches/${d.batch_id}`);
  return { ok: true, message: `${d.package_count} package(s) created, each with a unique QR code.` };
}

export async function setPackageStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...PLANT]);
  const parsed = parseForm(z.object({ package_id: z.uuid(), active: z.enum(["true", "false"]), reason: z.string().trim().optional(), batch_id: z.uuid() }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_package_status", {
    p_package_id: parsed.data.package_id, p_active: parsed.data.active === "true", p_reason: parsed.data.reason ?? null,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath(`/batches/${parsed.data.batch_id}`);
  return { ok: true, message: parsed.data.active === "true" ? "QR code reactivated." : "QR code deactivated." };
}

export async function deactivateRun(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...PLANT]);
  const parsed = parseForm(z.object({ batch_id: z.uuid(), reason: z.string().trim().min(5, "Give a reason (e.g. recall)") }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { data: pk } = await supabase.from("packages").select("id").eq("batch_id", parsed.data.batch_id).eq("status", "active");
  for (const p of pk ?? []) {
    const { error } = await supabase.rpc("set_package_status", { p_package_id: p.id, p_active: false, p_reason: parsed.data.reason });
    if (error) return { error: dbErrorMessage(error) };
  }
  revalidatePath(`/batches/${parsed.data.batch_id}`);
  return { ok: true, message: `${pk?.length ?? 0} QR code(s) deactivated.` };
}
