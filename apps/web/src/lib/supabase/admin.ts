import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createDemoClient } from "@/demo/mock-client";
import { DEMO_MODE, SUPABASE_URL } from "./env";

/**
 * Service-role client. BYPASSES RLS. Only use after an explicit server-side
 * authorization check, and only for operations the anon client cannot do
 * (inviting users with privileged roles).
 */
function realAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured on the server.");
  }
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function createAdminClient() {
  if (DEMO_MODE) return createDemoClient(null) as unknown as ReturnType<typeof realAdmin>;
  return realAdmin();
}
