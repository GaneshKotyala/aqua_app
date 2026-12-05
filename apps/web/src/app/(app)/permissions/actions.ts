"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import type { ActionState } from "@/lib/actions/state";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

export async function saveRolePermissions(_: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("manage_permissions");
  const supabase = await createClient();
  const wanted = new Set(fd.getAll("grant").map(String)); // "role:permission"
  const { data: current } = await supabase.from("role_permissions").select("role, permission_key");
  const have = new Set((current ?? []).map((r) => `${r.role}:${r.permission_key}`));
  const add = [...wanted].filter((k) => !have.has(k) && !k.startsWith("super_admin:"));
  const remove = [...have].filter((k) => !wanted.has(k) && !k.startsWith("super_admin:"));
  for (const k of add) {
    const [role, permission_key] = k.split(":");
    const { error } = await supabase.from("role_permissions").insert({ role, permission_key });
    if (error) return { error: dbErrorMessage(error) };
  }
  for (const k of remove) {
    const [role, permission_key] = k.split(":");
    const { error } = await supabase.from("role_permissions").delete().eq("role", role).eq("permission_key", permission_key);
    if (error) return { error: dbErrorMessage(error) };
  }
  revalidatePath("/permissions");
  return { ok: true, message: `Saved (${add.length} granted, ${remove.length} revoked).` };
}

export async function setUserOverride(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requirePermission("manage_permissions");
  const user_id = String(fd.get("user_id") ?? "");
  const permission_key = String(fd.get("permission_key") ?? "");
  const mode = String(fd.get("mode") ?? "");
  const supabase = await createClient();
  const { error } = mode === "default"
    ? await supabase.from("user_permission_overrides").delete().eq("user_id", user_id).eq("permission_key", permission_key)
    : await supabase.from("user_permission_overrides").upsert({ user_id, permission_key, granted: mode === "grant", set_by: session.profile.id });
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/permissions");
  return { ok: true, message: "Override saved." };
}
