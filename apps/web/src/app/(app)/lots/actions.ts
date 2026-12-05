"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

/** Collect rows of (id, qty) from repeated `src_id` / `src_qty` inputs. Blank quantities are skipped. */
function sources(fd: FormData, idKey: string) {
  const ids = fd.getAll("src_id").map(String);
  const qtys = fd.getAll("src_qty").map((v) => String(v).trim());
  return ids
    .map((id, i) => ({ id, qty: qtys[i] ?? "" }))
    .filter((r) => r.qty !== "" && Number.isFinite(Number(r.qty)) && Number(r.qty) > 0)
    .map((r) => ({ [idKey]: r.id, quantity_kg: Number(r.qty) }));
}

async function plantOrg(fd: FormData) {
  const session = await requireUser(["plant_manager", "admin", "super_admin"]);
  return session.profile.role === "plant_manager" ? session.profile.organization_id : String(fd.get("plant_org_id") ?? "") || null;
}

export async function createLot(_: ActionState, fd: FormData): Promise<ActionState> {
  const plant = await plantOrg(fd);
  if (!plant) return { error: "Select the processing plant" };
  const src = sources(fd, "procurement_id");
  if (!src.length) return { error: "Enter a received quantity for at least one procurement" };
  const p = z.object({
    received_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    received_kg: z.coerce.number().positive("Received weight must be positive"),
    rejected_kg: z.coerce.number().min(0).default(0),
    inspection_remarks: z.string().optional(),
  }).safeParse({
    received_date: fd.get("received_date"), received_kg: fd.get("received_kg"),
    rejected_kg: fd.get("rejected_kg") || 0, inspection_remarks: fd.get("inspection_remarks") || undefined,
  });
  if (!p.success) return { error: p.error.issues[0].message };
  const inspection: Record<string, string | number> = {};
  for (const k of ["temperature_c", "freshness", "antibiotic_screen", "sulphite", "appearance", "odour"]) {
    const v = String(fd.get(`insp.${k}`) ?? "").trim();
    if (v) inspection[k] = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_incoming_lot", {
    p_plant_org_id: plant, p_received_date: p.data.received_date, p_received_kg: p.data.received_kg,
    p_rejected_kg: p.data.rejected_kg, p_sources: src, p_inspection: inspection, p_inspection_remarks: p.data.inspection_remarks ?? null,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/lots");
  redirect(`/lots?focus=${data}`);
}

export async function createBatch(_: ActionState, fd: FormData): Promise<ActionState> {
  const plant = await plantOrg(fd);
  if (!plant) return { error: "Select the processing plant" };
  const src = sources(fd, "lot_id");
  if (!src.length) return { error: "Enter a quantity for at least one incoming lot" };
  const method = String(fd.get("processing_method") ?? "").trim();
  const form = String(fd.get("product_form") ?? "").trim();
  if (!method || !form) return { error: "Processing method and product form are required" };
  const activities = String(fd.get("activities") ?? "").split(",").map((s) => s.trim()).filter(Boolean).map((step) => ({ step }));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_processing_batch", {
    p_plant_org_id: plant, p_sources: src, p_processing_method: method, p_product_form: form,
    p_grading: String(fd.get("grading") ?? "") || null, p_processing_date: String(fd.get("processing_date") ?? "") || null,
    p_operator_name: String(fd.get("operator_name") ?? "") || null, p_activities: activities,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/batches");
  redirect(`/batches/${data}`);
}
