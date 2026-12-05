import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { AppRole } from "./roles";

export type Profile = {
  id: string;
  code: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: AppRole;
  status: "pending" | "approved" | "rejected" | "suspended";
  organization_id: string | null;
  district: string | null;
  rejection_reason: string | null;
  organization?: { id: string; name: string; org_type: string } | null;
};

export type Session = { profile: Profile; permissions: string[] };

/** Current user, profile and effective permissions. Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const [{ data: profile }, { data: perms }] = await Promise.all([
    supabase.from("profiles").select("*, organization:organizations(id, name, org_type)").eq("id", uid).single(),
    supabase.rpc("my_permissions"),
  ]);
  if (!profile) return null;
  return { profile: profile as Profile, permissions: (perms as string[] | null) ?? [] };
});

/** Require a signed-in, approved user (optionally with one of the given roles). */
export async function requireUser(roles?: AppRole[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.profile.status !== "approved") redirect("/pending");
  if (roles && !roles.includes(session.profile.role)) redirect("/dashboard?denied=1");
  return session;
}

export function can(session: Session, permission: string) {
  return session.profile.role === "super_admin" || session.permissions.includes(permission);
}

export async function requirePermission(permission: string): Promise<Session> {
  const session = await requireUser();
  if (!can(session, permission)) redirect("/dashboard?denied=1");
  return session;
}
