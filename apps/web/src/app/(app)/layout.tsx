import { AppShell } from "@/components/app-shell";
import { DemoBanner } from "@/components/demo-banner";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  return (
    <>
      <DemoBanner />
      <AppShell session={session}>{children}</AppShell>
    </>
  );
}
