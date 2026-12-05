"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

export async function savePublicTrace(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requirePermission("manage_settings");
  const value = Object.fromEntries(["show_village", "show_mandal", "show_farmer_first_name", "show_pond_code"].map((k) => [k, fd.get(k) === "on"]));
  const supabase = await createClient();
  const { error } = await supabase.from("platform_settings").update({ value, updated_by: session.profile.id }).eq("key", "public_trace");
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/settings");
  return { ok: true, message: "Public traceability settings saved. They apply immediately to every QR page." };
}

export async function savePricing(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requirePermission("manage_settings");
  const num = (k: string) => Math.max(0, Number(fd.get(k) ?? 0) || 0);
  const value = {
    model: String(fd.get("model") ?? "per_transaction"), currency: "INR",
    per_procurement_fee: num("per_procurement_fee"), per_package_fee: num("per_package_fee"), subscription_monthly: num("subscription_monthly"),
  };
  const supabase = await createClient();
  const { error } = await supabase.from("platform_settings").update({ value, updated_by: session.profile.id }).eq("key", "pricing");
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/settings");
  return { ok: true, message: "Pricing configuration saved." };
}
