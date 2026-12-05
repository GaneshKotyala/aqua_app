import { notFound } from "next/navigation";
import { BrandMark } from "@/components/brand";
import { QrCode } from "@/components/qr-code";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/utils";
import { PrintButton } from "./print-button";

export const metadata = { title: "QR labels" };

export default async function LabelsPage({ params }: PageProps<"/batches/[id]/labels">) {
  await requireUser(["super_admin", "admin", "plant_manager"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: b } = await supabase.from("processing_batches").select("code").eq("id", id).maybeSingle();
  if (!b) notFound();
  const { data: pk } = await supabase.from("packages")
    .select("id, code, public_token, run:packaging_runs(product_name, net_weight_kg, packaging_date, expiry_date)")
    .eq("batch_id", id).eq("status", "active").order("code").limit(5000);
  if (pk?.length) await supabase.rpc("log_qr_event", { p_package_ids: pk.map((p) => p.id), p_event: "label_printed" });
  return (
    <div>
      <div className="no-print mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{pk?.length ?? 0} active labels for batch {b.code}. Use your browser&apos;s print dialog (choose &quot;Save as PDF&quot; for a file).</p>
        <PrintButton />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 print:grid-cols-3">
        {(pk ?? []).map((p) => {
          const run = p.run as unknown as { product_name: string; net_weight_kg: number; packaging_date: string; expiry_date: string | null };
          return (
            <div key={p.id} className="flex break-inside-avoid items-center gap-2 rounded border bg-white p-2 text-[10px] leading-tight text-black">
              <QrCode token={p.public_token} size={96} />
              <div className="min-w-0">
                <p className="flex items-center gap-1 font-semibold"><BrandMark className="size-3.5" /> Aqua Origin</p>
                <p className="mt-0.5 line-clamp-2">{run.product_name}</p>
                <p>Net {Number(run.net_weight_kg)} kg</p>
                <p>Packed {fmtDate(run.packaging_date)}</p>
                {run.expiry_date && <p>Best before {fmtDate(run.expiry_date)}</p>}
                <p className="font-mono">{p.code} · {b.code}</p>
                <p className="text-[9px]">Scan to trace origin</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
