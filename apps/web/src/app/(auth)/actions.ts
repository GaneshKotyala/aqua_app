"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/supabase/env";
import { parseForm } from "@/lib/actions/helpers";
import type { ActionState } from "@/lib/actions/state";
import { mobileSchema } from "@/lib/validation";

const safeNext = (v: unknown) => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard");

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : SITE_URL;
}

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(z.object({ email: z.email("Enter a valid email"), password: z.string().min(1, "Password is required"), next: z.string().optional() }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { error: error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message };
  redirect(safeNext(parsed.data.next));
}

const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.email("Enter a valid email"),
  phone: mobileSchema,
  district: z.string().trim().min(2, "Select your district"),
  requested_role: z.enum(["farmer", "field_officer"], { error: "Only farmers and field officers can self-register" }),
  password: z.string().min(10, "Password must be at least 10 characters")
    .regex(/[A-Za-z]/, "Password needs a letter").regex(/\d/, "Password needs a number"),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });

export async function register(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(registerSchema, fd);
  if (!parsed.success) return parsed.error;
  const { email, password, full_name, phone, district, requested_role } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // requested_role is only a request: the database trigger accepts farmer/field_officer only, always pending.
      data: { full_name, phone, district, requested_role },
      emailRedirectTo: `${await origin()}/auth/callback?next=/pending`,
    },
  });
  if (error) return { error: error.message };
  redirect("/pending?registered=1");
}

export async function requestPasswordReset(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(z.object({ email: z.email("Enter a valid email") }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  // Same response whether or not the account exists (no account enumeration)
  return { ok: true, message: "If an account exists for that email, a reset link has been sent." };
}

export async function updatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(z.object({
    password: z.string().min(10, "Password must be at least 10 characters").regex(/[A-Za-z]/, "Password needs a letter").regex(/\d/, "Password needs a number"),
    confirm: z.string(),
  }).refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] }), fd);
  if (!parsed.success) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
