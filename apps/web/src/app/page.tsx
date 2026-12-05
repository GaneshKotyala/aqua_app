import Link from "next/link";
import { redirect } from "next/navigation";
import { Factory, Fish, QrCode, ShieldCheck, Sprout, Truck } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { getSession } from "@/lib/auth";
import { TraceLookupForm } from "./trace-lookup-form";

const STEPS = [
  { icon: Sprout, title: "Farm & pond", text: "Farmers, ponds and GPS locations registered by field officers." },
  { icon: ShieldCheck, title: "Verified culture", text: "Stocking, inspections and harvests verified in the field." },
  { icon: Truck, title: "Procurement", text: "Every purchase linked to the exact harvest it came from." },
  { icon: Factory, title: "Processing", text: "Lots, batches and packs keep their full lineage, even when merged." },
  { icon: QrCode, title: "QR on every pack", text: "Consumers scan to see the verified origin of their seafood." },
];

export default async function Home() {
  const session = await getSession().catch(() => null);
  if (session) redirect("/dashboard");
  return (
    <main className="min-h-screen bg-[linear-gradient(160deg,oklch(0.25_0.05_235),oklch(0.33_0.08_215)_60%,oklch(0.45_0.09_195))] text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Brand light />
        <div className="flex gap-2">
          <Link href="/register" className={buttonVariants({ variant: "ghost", className: "text-white hover:bg-white/10" })}>Register</Link>
          <Link href="/login" className={buttonVariants({ className: "bg-white text-[oklch(0.3_0.07_225)] hover:bg-white/90" })}>Sign in</Link>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-10 lg:grid-cols-[1.2fr_1fr] lg:pt-20">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
            <Fish className="size-3.5" /> Built for shrimp and fish farming in Andhra Pradesh
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Seafood you can trace from pond to pack.
          </h1>
          <p className="mt-4 max-w-xl text-white/75">
            Aqua Origin connects farmers, field officers, buyers, processing plants and exporters on one
            verified record — so every package carries its true origin.
          </p>
          <div className="mt-8 max-w-md rounded-xl bg-white/10 p-4 backdrop-blur">
            <p className="mb-2 text-sm font-medium">Check a product</p>
            <TraceLookupForm />
          </div>
        </div>
        <div className="grid content-start gap-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="flex items-start gap-3 rounded-xl bg-white/[0.07] p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15"><s.icon className="size-4.5" /></span>
              <div>
                <p className="font-medium">{i + 1}. {s.title}</p>
                <p className="text-sm text-white/70">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <footer className="mx-auto max-w-6xl px-6 pb-8 text-xs text-white/50">
        Aqua Origin is an independent private traceability platform. It is not a government system and does not
        issue certifications.
      </footer>
    </main>
  );
}
