import { DEMO_PASSWORD, DEMO_USERS } from "@/demo/mock-client";
import { DEMO_MODE } from "@/lib/supabase/env";
import { ROLE_LABELS } from "@/lib/roles";
import { signIn } from "../actions";
import type { AppRole } from "@/lib/roles";

/** Demo mode only: one-click sign-in as each sample user. */
export function DemoAccounts({ next }: { next: string }) {
  if (!DEMO_MODE) return null;
  const action = async (fd: FormData) => {
    "use server";
    await signIn({}, fd);
  };
  return (
    <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-amber-900">Demo mode — sign in as a sample user</p>
      <p className="mb-3 text-xs text-amber-800">No backend is connected. Password for all: <code>{DEMO_PASSWORD}</code></p>
      <div className="grid gap-2 sm:grid-cols-2">
        {DEMO_USERS.map((u) => (
          <form key={u.id} action={action}>
            <input type="hidden" name="email" value={u.email} />
            <input type="hidden" name="password" value={DEMO_PASSWORD} />
            <input type="hidden" name="next" value={next} />
            <button className="w-full rounded-md border bg-white px-3 py-2 text-left text-sm hover:bg-amber-100">
              <span className="block font-medium">{ROLE_LABELS[u.role as AppRole] ?? u.role}{u.status !== "approved" ? " (pending)" : ""}</span>
              <span className="block truncate text-xs text-muted-foreground">{u.full_name}</span>
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
