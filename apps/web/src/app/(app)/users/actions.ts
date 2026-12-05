"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { can, requireUser } from "@/lib/auth";
import { parseForm } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { ALL_ROLES, ORG_ROLES, type AppRole } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/utils";

/** Best-effort email notification through the `notify` Edge Function. Never blocks the action. */
async function notify(payload: Record<string, unknown>) {
  try {
    const supabase = await createClient();
    await supabase.functions.invoke("notify", { body: payload });
  } catch {
    /* email is optional; the in-app status is the source of truth */
  }
}

export async function setAccountStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["super_admin", "admin"]);
  const parsed = parseForm(z.object({
    id: z.uuid(), status: z.enum(["approved", "rejected", "suspended"]), reason: z.string().trim().max(500).optional(),
  }).refine((v) => v.status === "approved" || !!v.reason, { message: "A reason is required", path: ["reason"] }), fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles")
    .update({ status: d.status, rejection_reason: d.status === "approved" ? null : d.reason })
    .eq("id", d.id).select("email, full_name").maybeSingle();
  if (error) return { error: dbErrorMessage(error) };
  if (!data) return { error: "You cannot change this account." };
  await notify({ type: "account_status", email: data.email, name: data.full_name, status: d.status, reason: d.reason ?? null });
  revalidatePath("/users");
  return { ok: true, message: `Account ${d.status}.` };
}

export async function updateUserRole(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser(["super_admin", "admin"]);
  const parsed = parseForm(z.object({ id: z.uuid(), role: z.enum(ALL_ROLES as [AppRole, ...AppRole[]]), organization_id: z.uuid().optional() }), fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  if ((d.role === "admin" || d.role === "super_admin") && !can(session, "manage_admins")) return { error: "Only Super Admin can assign admin roles." };
  if (ORG_ROLES.includes(d.role) && !d.organization_id) return { error: "This role requires an organization." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("profiles").update({ role: d.role, organization_id: d.organization_id ?? null }, { count: "exact" }).eq("id", d.id);
  if (error) return { error: dbErrorMessage(error) };
  if (!count) return { error: "You cannot change this account." };
  revalidatePath("/users");
  return { ok: true, message: "Role updated." };
}

const inviteSchema = z.object({
  email: z.email(), full_name: z.string().trim().min(2).max(120), phone: z.string().trim().max(20).optional(),
  role: z.enum(ALL_ROLES as [AppRole, ...AppRole[]]), organization_id: z.uuid().optional(),
});

/**
 * Creates an account with a privileged role. Authorization is checked here against the caller's
 * session, then the service-role client invites the user and sets their role.
 */
export async function inviteUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser(["super_admin", "admin"]);
  if (!can(session, "manage_users")) return { error: "You are not allowed to create users." };
  const parsed = parseForm(inviteSchema, fd);
  if (!parsed.success) return parsed.error;
  const d = parsed.data;
  if (d.role === "super_admin" && session.profile.role !== "super_admin") return { error: "Only a Super Admin can create Super Admin accounts." };
  if (d.role === "admin" && !can(session, "manage_admins")) return { error: "Only Super Admin can create Admin accounts." };
  if (ORG_ROLES.includes(d.role) && !d.organization_id) return { error: "Select the user's organization." };

  let admin;
  try { admin = createAdminClient(); } catch (e) { return { error: (e as Error).message }; }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const origin = host ? `${h.get("x-forwarded-proto") ?? "http"}://${host}` : SITE_URL;
  const { data, error } = await admin.auth.admin.inviteUserByEmail(d.email, {
    data: { full_name: d.full_name, phone: d.phone },
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  if (error || !data.user) return { error: error?.message ?? "Invite failed" };
  const { error: pErr } = await admin.from("profiles").update({
    role: d.role, status: "approved", organization_id: d.organization_id ?? null, approved_by: session.profile.id, approved_at: new Date().toISOString(),
  }).eq("id", data.user.id);
  if (pErr) return { error: `User invited, but role assignment failed: ${pErr.message}` };
  await admin.auth.admin.updateUserById(data.user.id, { app_metadata: { role: d.role, organization_id: d.organization_id ?? null } });
  revalidatePath("/users");
  return { ok: true, message: `Invitation sent to ${d.email}. They set their password from the email link.` };
}
