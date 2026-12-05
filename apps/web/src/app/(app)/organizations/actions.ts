"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { parseForm } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { ORG_TYPES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

export async function createOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["super_admin", "admin"]);
  const parsed = parseForm(z.object({
    name: z.string().trim().min(2).max(160), org_type: z.enum(ORG_TYPES), contact_name: z.string().optional(),
    contact_email: z.email().optional(), contact_phone: z.string().optional(), address: z.string().optional(),
    district: z.string().optional(), state: z.string().default("Andhra Pradesh"), gst_number: z.string().optional(),
  }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").insert(parsed.data);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/organizations");
  return { ok: true, message: "Organization created. Super Admin approval may be required before it is active." };
}

export async function setOrganizationStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["super_admin", "admin"]);
  const parsed = parseForm(z.object({ id: z.uuid(), status: z.enum(["approved", "rejected", "suspended"]) }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error, count } = await supabase.from("organizations").update({ status: parsed.data.status }, { count: "exact" }).eq("id", parsed.data.id);
  if (error) return { error: dbErrorMessage(error) };
  if (!count) return { error: "You cannot change this organization." };
  revalidatePath("/organizations");
  return { ok: true, message: `Organization ${parsed.data.status}.` };
}
