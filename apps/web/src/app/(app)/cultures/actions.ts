"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { parseForm, uploadAttachments } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { CULTURE_EVENT_TYPES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { cultureEventSchema, cultureSchema, harvestSchema } from "@/lib/validation";
import { dbErrorMessage } from "@/lib/utils";

const EDITORS = ["field_officer", "admin", "super_admin"] as const;

export async function createCulture(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser([...EDITORS]);
  const parsed = parseForm(cultureSchema, fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { data, error } = await supabase.from("cultures").insert({
    ...parsed.data,
    farmer_id: "00000000-0000-0000-0000-000000000000", // derived from the pond by the database
    field_officer_id: session.profile.role === "field_officer" ? session.profile.id : null,
    status: "active",
  }).select("id").single();
  if (error) return { error: dbErrorMessage(error) };
  const up = await uploadAttachments(supabase, fd, "photos", "culture", data.id, { caption: "Stocking photo" });
  if (up.error) return { error: up.error };
  revalidatePath("/cultures");
  redirect(`/cultures/${data.id}`);
}

export async function addCultureEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS, "verifier"]);
  const parsed = parseForm(cultureEventSchema, fd);
  if (!parsed.success) return parsed.error;
  const def = CULTURE_EVENT_TYPES.find((t) => t.value === parsed.data.event_type);
  if (!def) return { error: "Unknown event type" };
  const data: Record<string, string | number | boolean> = {};
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("data.") || typeof v !== "string" || v.trim() === "") continue;
    const key = k.slice(5);
    if (!/^[a-z_]{1,40}$/.test(key)) continue;
    data[key] = v === "true" ? true : v === "false" ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v.trim().slice(0, 300);
  }
  const supabase = await createClient();
  const { data: ev, error } = await supabase.from("culture_events").insert({
    culture_id: parsed.data.culture_id, event_type: def.value, stage: def.stage, event_date: parsed.data.event_date,
    remarks: parsed.data.remarks, data, is_inspection: Boolean(def.inspection),
  }).select("id").single();
  if (error) return { error: dbErrorMessage(error) };
  const up = await uploadAttachments(supabase, fd, "photos", "culture_event", ev.id, { caption: def.label });
  if (up.error) return { error: up.error };
  revalidatePath(`/cultures/${parsed.data.culture_id}`);
  return { ok: true, message: `${def.label} recorded.` };
}

export async function recordHarvest(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser([...EDITORS]);
  const parsed = parseForm(harvestSchema, fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { data, error } = await supabase.from("harvests").insert({
    ...parsed.data,
    rejected_kg: parsed.data.rejected_kg ?? 0,
    species: "", farmer_id: "00000000-0000-0000-0000-000000000000", pond_id: "00000000-0000-0000-0000-000000000000",
    field_officer_id: session.profile.role === "field_officer" ? session.profile.id : null,
  }).select("id").single();
  if (error) return { error: dbErrorMessage(error) };
  const up = await uploadAttachments(supabase, fd, "photos", "harvest", data.id, { caption: "Harvest photo" });
  if (up.error) return { error: up.error };
  revalidatePath(`/cultures/${parsed.data.culture_id}`);
  revalidatePath("/harvests");
  return { ok: true, message: "Harvest recorded. It must be verified before it can be procured." };
}

export async function setCultureStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser([...EDITORS]);
  const parsed = parseForm(z.object({ culture_id: z.uuid(), status: z.enum(["completed", "abandoned"]) }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error, count } = await supabase.from("cultures").update({ status: parsed.data.status }, { count: "exact" })
    .eq("id", parsed.data.culture_id).in("status", ["planned", "active", "harvesting"]);
  if (error) return { error: dbErrorMessage(error) };
  if (!count) return { error: "Culture could not be updated." };
  revalidatePath(`/cultures/${parsed.data.culture_id}`);
  return { ok: true, message: `Culture marked ${parsed.data.status}.` };
}
