import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { traceUrl } from "@/lib/qr";
import { createClient } from "@/lib/supabase/server";

type Spec = { table: string; select: string; order: string; flatten?: (r: Record<string, unknown>) => Record<string, unknown> };
const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Record<string, unknown> | null;

const SPECS: Record<string, Spec> = {
  farmers: { table: "farmers", order: "code", select: "code, full_name, mobile, email, village, mandal, district, state, pincode, verification_status, created_at" },
  ponds: {
    table: "ponds", order: "code",
    select: "code, name, area_acres, depth_m, pond_type, water_type, ownership_type, latitude, longitude, verification_status, created_at, farmer:farmers(code, full_name, district)",
    flatten: ({ farmer, ...r }) => ({ ...r, farmer_code: one(farmer)?.code, farmer_name: one(farmer)?.full_name, district: one(farmer)?.district }),
  },
  cultures: {
    table: "cultures", order: "code",
    select: "code, species, culture_type, seed_supplier, seed_quantity, stocking_date, expected_harvest_date, actual_harvest_date, status, verification_status, pond:ponds(code), farmer:farmers(code, full_name)",
    flatten: ({ pond, farmer, ...r }) => ({ ...r, pond_code: one(pond)?.code, farmer_code: one(farmer)?.code, farmer_name: one(farmer)?.full_name }),
  },
  harvests: {
    table: "harvests", order: "code",
    select: "code, harvest_date, species, quantity_kg, rejected_kg, count_per_kg, size_grade, quality_grade, harvest_method, is_partial, verification_status, culture:cultures(code), pond:ponds(code), farmer:farmers(code, full_name)",
    flatten: ({ culture, pond, farmer, ...r }) => ({ ...r, culture_code: one(culture)?.code, pond_code: one(pond)?.code, farmer_code: one(farmer)?.code, farmer_name: one(farmer)?.full_name }),
  },
  procurements: {
    table: "procurements", order: "code",
    select: "code, procurement_date, species, product_grade, quantity_kg, price_per_kg, total_amount, amount_paid, payment_status, payment_reference, vehicle_number, lot_reference, buyer:organizations!procurements_buyer_org_id_fkey(name), harvest:harvests(code), farmer:farmers(code, full_name)",
    flatten: ({ buyer, harvest, farmer, ...r }) => ({ ...r, buyer: one(buyer)?.name, harvest_code: one(harvest)?.code, farmer_code: one(farmer)?.code, farmer_name: one(farmer)?.full_name }),
  },
  lots: {
    table: "incoming_lots", order: "code",
    select: "code, received_date, received_kg, rejected_kg, accepted_kg, status, inspection_remarks, plant:organizations(name), sources:incoming_lot_sources(quantity_kg, procurement:procurements(code))",
    flatten: ({ plant, sources, ...r }) => ({ ...r, plant: one(plant)?.name, procurements: (sources as { quantity_kg: number; procurement: { code: string } }[]).map((s) => `${s.procurement.code}:${s.quantity_kg}`).join(" | ") }),
  },
  batches: {
    table: "processing_batches", order: "code",
    select: "code, processing_date, species, product_form, grading, processing_method, raw_weight_kg, processed_weight_kg, rejected_kg, wastage_kg, status, plant:organizations(name), sources:batch_sources(quantity_kg, lot:incoming_lots(code))",
    flatten: ({ plant, sources, ...r }) => ({ ...r, plant: one(plant)?.name, source_lots: (sources as { quantity_kg: number; lot: { code: string } }[]).map((s) => `${s.lot.code}:${s.quantity_kg}`).join(" | ") }),
  },
  packages: {
    table: "packages", order: "code",
    select: "code, public_token, status, status_reason, created_at, batch:processing_batches(code), run:packaging_runs(product_name, net_weight_kg, packaging_date, expiry_date)",
    flatten: ({ batch, run, public_token, ...r }) => ({ ...r, batch_code: one(batch)?.code, product: one(run)?.product_name, net_weight_kg: one(run)?.net_weight_kg, packaging_date: one(run)?.packaging_date, expiry_date: one(run)?.expiry_date, trace_url: traceUrl(String(public_token)) }),
  },
  audit: { table: "audit_log", order: "id", select: "id, created_at, table_name, record_id, action, actor_id, actor_role" },
};

function csvCell(v: unknown) {
  if (v === null || v === undefined) return "";
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // prevent formula injection in Excel
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV export (opens in Excel). Every query runs with the caller's session, so RLS limits the rows. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.profile.status !== "approved") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const type = req.nextUrl.searchParams.get("type") ?? "";
  const spec = SPECS[type];
  if (!spec) return NextResponse.json({ error: "Unknown export type" }, { status: 400 });
  const supabase = await createClient();
  let q = supabase.from(spec.table).select(spec.select).order(spec.order).limit(50000);
  const batch = req.nextUrl.searchParams.get("batch");
  if (type === "packages" && batch) q = q.eq("batch_id", batch);
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const dateCol = { harvests: "harvest_date", procurements: "procurement_date", lots: "received_date", batches: "processing_date" }[type];
  if (dateCol && from) q = q.gte(dateCol, from);
  if (dateCol && to) q = q.lte(dateCol, to);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const rows = ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => (spec.flatten ? spec.flatten(r) : r));
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const csv = "\uFEFF" + [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="aqua-origin-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
