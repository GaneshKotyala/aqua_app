import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createDemoClient } from "@/demo/mock-client";
import { DEMO_MODE, SUPABASE_ANON_KEY, SUPABASE_URL, assertSupabaseEnv } from "./env";

type CookieStore = Awaited<ReturnType<typeof cookies>>;

function realClient(cookieStore: CookieStore) {
  assertSupabaseEnv();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Supabase client bound to the signed-in user's session. All queries go through RLS. */
export async function createClient() {
  const cookieStore = await cookies();
  // Demo mode (no Supabase keys): read-only sample data, see src/demo.
  if (DEMO_MODE) return createDemoClient(cookieStore) as unknown as ReturnType<typeof realClient>;
  return realClient(cookieStore);
}
