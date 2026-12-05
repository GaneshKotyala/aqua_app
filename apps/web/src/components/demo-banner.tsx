import { DEMO_MODE } from "@/lib/supabase/env";

/** Shown on every signed-in page while no Supabase project is connected. */
export function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      <strong>Demo mode</strong> — showing sample data, changes are not saved. Add your Supabase keys to <code>apps/web/.env.local</code> to go live.
    </div>
  );
}
