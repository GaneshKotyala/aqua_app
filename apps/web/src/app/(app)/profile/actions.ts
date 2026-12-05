"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { parseForm } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

export async function updateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser();
  const parsed = parseForm(z.object({ full_name: z.string().trim().min(2).max(120), phone: z.string().trim().max(20).optional() }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.full_name, phone: parsed.data.phone ?? null }).eq("id", session.profile.id);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/profile");
  return { ok: true, message: "Profile saved." };
}
