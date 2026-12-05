import Link from "next/link";
import { Brand } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,oklch(0.93_0.04_205),var(--background)_60%)] px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex justify-center"><Brand /></Link>
        {children}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Independent private platform · not affiliated with MPEDA or any government agency
        </p>
      </div>
    </main>
  );
}
