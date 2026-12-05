import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { CircleAlert, CircleCheck, CircleHelp, Factory, Fish, MapPin, Package, Snowflake } from "lucide-react";
import { Brand } from "@/components/brand";
import { productFormLabel, speciesLabel } from "@/lib/roles";
import { createDemoClient } from "@/demo/mock-client";
import { DEMO_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { cn, fmtDate, humanize } from "@/lib/utils";

type Origin = {
  harvest_code: string; harvest_date: string; species: string; size_grade: string | null; count_per_kg: number | null; harvest_method: string | null;
  harvest_verified: boolean; culture_code: string; culture_type: string; stocking_date: string; culture_days: number; seed_supplier: string | null;
  culture_verified: boolean; inspection_count: number; stages_recorded: string[]; pond_code: string | null; pond_type: string; water_type: string | null;
  pond_verified: boolean; village: string | null; mandal: string | null; district: string; state: string; farmer_name: string | null; farmer_verified: boolean;
};
type Trace = {
  found: boolean; active?: boolean; message?: string; package_code?: string;
  product?: { name: string; type: string; net_weight_kg: number; packaging_date: string; expiry_date: string | null; storage_conditions: string | null; image_path: string | null };
  batch?: { code: string; species: string; product_form: string; grading: string | null; processing_method: string; processing_date: string };
  plant?: { name: string; district: string | null; state: string | null };
  origins?: Origin[]; all_records_verified?: boolean; timeline?: { date: string; label: string; detail: string }[];
};

/** Anonymous client: the page only ever calls the public, sanitized trace function. */
function realAnon() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}
function anon() {
  if (DEMO_MODE) return createDemoClient(null) as unknown as ReturnType<typeof realAnon>;
  return realAnon();
}

async function load(token: string): Promise<Trace> {
  const { data, error } = await anon().rpc("get_public_trace", { p_token: token });
  if (error || !data) return { found: false };
  return data as Trace;
}

export async function generateMetadata({ params }: PageProps<"/traceability/[token]">): Promise<Metadata> {
  const t = await load((await params).token);
  return { title: t.product?.name ? `${t.product.name} — Origin` : "Product origin", robots: { index: false } };
}

function Check({ ok, label }: { ok: boolean | null; label: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
      ok === true ? "bg-success/12 text-success" : ok === false ? "bg-warning/20 text-[oklch(0.45_0.11_60)]" : "bg-muted text-muted-foreground")}>
      {ok === true ? <CircleCheck className="size-3.5" /> : ok === false ? <CircleAlert className="size-3.5" /> : <CircleHelp className="size-3.5" />}
      {label}: {ok === true ? "Verified" : ok === false ? "Not verified" : "Not available"}
    </span>
  );
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-b py-2 text-sm last:border-0">
    <span className="text-muted-foreground">{k}</span>
    <span className="text-right font-medium">{v ?? <span className="font-normal text-muted-foreground">Not available</span>}</span>
  </div>
);

export default async function PublicTracePage({ params }: PageProps<"/traceability/[token]">) {
  const { token } = await params;
  const t = await load(token);
  if (t.found && t.active) {
    const ua = (await headers()).get("user-agent");
    await anon().rpc("record_qr_scan", { p_token: token, p_user_agent: ua, p_source: "web" });
  }

  const shell = (body: React.ReactNode) => (
    <main className="min-h-screen bg-[linear-gradient(180deg,oklch(0.95_0.03_205),var(--background)_320px)]">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
        <Link href="/"><Brand /></Link>
        <span className="text-xs text-muted-foreground">Product traceability</span>
      </header>
      <div className="mx-auto grid max-w-2xl gap-4 px-4 pb-12">{body}</div>
    </main>
  );

  if (!t.found) {
    return shell(
      <div className="rounded-xl border bg-card p-8 text-center">
        <CircleHelp className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-3 text-xl font-semibold">Code not recognized</h1>
        <p className="mt-1 text-sm text-muted-foreground">This QR code is not registered with Aqua Origin. Check that you scanned the full code, or contact the seller.</p>
      </div>,
    );
  }
  if (!t.active) {
    return shell(
      <div className="rounded-xl border border-destructive/30 bg-card p-8 text-center">
        <CircleAlert className="mx-auto size-10 text-destructive" />
        <h1 className="mt-3 text-xl font-semibold">QR code deactivated</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.message} Package {t.package_code}. Please contact the seller before consuming this product.</p>
      </div>,
    );
  }

  const p = t.product!, b = t.batch!, origins = t.origins ?? [];
  const img = p.image_path && !DEMO_MODE ? `${SUPABASE_URL}/storage/v1/object/public/public-media/${p.image_path}` : null;
  const regions = [...new Set(origins.map((o) => [o.mandal, o.district].filter(Boolean).join(", ")))];
  return shell(
    <>
      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={p.name} className="aspect-[16/9] w-full object-cover" />
        )}
        <div className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-primary">{speciesLabel(b.species)}</p>
          <h1 className="mt-1 text-2xl font-semibold leading-tight">{p.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Package {t.package_code} · Batch {b.code} · Net {Number(p.net_weight_kg)} kg</p>
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm">
            {t.all_records_verified ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />}
            <p>
              {t.all_records_verified
                ? "Every farm, pond, culture and harvest record behind this pack was checked by an Aqua Origin verification officer."
                : "Some origin records behind this pack have not been verified yet. Details below show what is and is not verified."}
              <span className="mt-1 block text-xs text-muted-foreground">
                Verification means records were reviewed in the Aqua Origin system. It is not a government certification or a food-safety certificate.
              </span>
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-1 flex items-center gap-2 font-semibold"><MapPin className="size-4 text-primary" /> Origin</h2>
        <p className="mb-3 text-sm text-muted-foreground">Farmed in {regions.join(" · ") || "—"}, {origins[0]?.state ?? "India"}</p>
        <div className="grid gap-3">
          {origins.map((o) => (
            <div key={o.harvest_code} className="rounded-lg border p-3">
              <div className="mb-2 flex flex-wrap gap-1.5">
                <Check ok={o.farmer_verified} label="Farmer" /><Check ok={o.pond_verified} label="Pond" />
                <Check ok={o.culture_verified} label="Culture" /><Check ok={o.harvest_verified} label="Harvest" />
              </div>
              <Row k="Farm location" v={[o.village, o.mandal, o.district].filter(Boolean).join(", ")} />
              {o.farmer_name && <Row k="Farmer" v={o.farmer_name} />}
              <Row k="Pond" v={[o.pond_code, humanize(o.pond_type), o.water_type && `${o.water_type} water`].filter(Boolean).join(" · ")} />
              <Row k="Culture" v={`${humanize(o.culture_type)} · ${o.culture_days} days`} />
              <Row k="Stocked" v={fmtDate(o.stocking_date)} />
              <Row k="Seed source" v={o.seed_supplier} />
              <Row k="Field inspections recorded" v={String(o.inspection_count)} />
              <Row k="Harvested" v={fmtDate(o.harvest_date)} />
              <Row k="Size" v={[o.size_grade, o.count_per_kg && `${o.count_per_kg} pcs/kg`].filter(Boolean).join(" · ") || null} />
              <Row k="Harvest method" v={o.harvest_method} />
            </div>
          ))}
          {!origins.length && <p className="text-sm text-muted-foreground">Origin information is not available for this pack.</p>}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Factory className="size-4 text-primary" /> Processing & packing</h2>
        <Row k="Processing plant" v={t.plant?.name} />
        <Row k="Plant location" v={[t.plant?.district, t.plant?.state].filter(Boolean).join(", ") || null} />
        <Row k="Product form" v={productFormLabel(b.product_form)} />
        <Row k="Grade" v={b.grading} />
        <Row k="Processing" v={b.processing_method} />
        <Row k="Processed on" v={fmtDate(b.processing_date)} />
        <Row k="Packed on" v={fmtDate(p.packaging_date)} />
        <Row k="Best before" v={p.expiry_date ? fmtDate(p.expiry_date) : null} />
        {p.storage_conditions && <p className="mt-3 flex items-start gap-2 rounded-md bg-accent/60 px-3 py-2 text-sm"><Snowflake className="mt-0.5 size-4 shrink-0" />{p.storage_conditions}</p>}
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Package className="size-4 text-primary" /> Journey</h2>
        <ol className="relative grid gap-4 border-l-2 border-primary/25 pl-5">
          {(t.timeline ?? []).map((s, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[27px] top-1 grid size-3.5 place-items-center rounded-full border-2 border-card bg-primary" />
              <p className="text-sm font-medium">{s.label}</p>
              <p className="text-xs text-muted-foreground">{fmtDate(s.date)} · {s.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <p className="flex items-center justify-center gap-1 text-center text-xs text-muted-foreground">
        <Fish className="size-3.5" /> Traceability by Aqua Origin, an independent private platform. Not affiliated with MPEDA or any government agency.
      </p>
    </>,
  );
}
