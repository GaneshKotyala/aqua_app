import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { ColumnChart, RankChart, TrendChart } from "@/components/charts";
import { PageHeader, StatCard } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS, speciesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fmtInr, fmtKg, fmtNum } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

type Summary = Record<string, number | string>;

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const session = await requireUser();
  const sp = await searchParams;
  const role = session.profile.role;
  const supabase = await createClient();
  const staff = role === "super_admin" || role === "admin";

  const [{ data: s }, monthly, species, districts, orgs] = await Promise.all([
    supabase.rpc("dashboard_summary"),
    supabase.rpc("dashboard_monthly", { p_months: 12 }),
    staff || role === "field_officer" || role === "farmer" ? supabase.rpc("dashboard_species") : Promise.resolve({ data: [] }),
    staff ? supabase.rpc("dashboard_districts") : Promise.resolve({ data: [] }),
    staff ? supabase.rpc("dashboard_organizations") : Promise.resolve({ data: [] }),
  ]);
  const sum = (s ?? {}) as Summary;
  const n = (k: string) => Number(sum[k] ?? 0);
  const months = ((monthly.data ?? []) as Record<string, string | number>[]).map((m) => ({
    ...m,
    label: new Date(String(m.month)).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
    harvest_kg: Number(m.harvest_kg), procured_kg: Number(m.procured_kg), processed_kg: Number(m.processed_kg),
    farmers: Number(m.farmers), ponds: Number(m.ponds), packages: Number(m.packages),
  }));

  const stats: Record<string, [string, React.ReactNode, string?, ("primary" | "success" | "warning" | "destructive")?][]> = {
    super_admin: [
      ["Organizations", fmtNum(n("organizations"))], ["Farmers", fmtNum(n("farmers"))], ["Field officers", fmtNum(n("field_officers"))],
      ["Ponds", fmtNum(n("ponds")), `${n("ponds_owned")} owned · ${n("ponds_leased")} leased`],
      ["Active cultures", fmtNum(n("cultures_active")), `${n("cultures_completed")} completed`, "success"],
      ["Harvested", fmtKg(n("harvest_kg"))], ["Procured", fmtKg(n("procured_kg")), fmtInr(n("procured_value"))],
      ["Processing plants", fmtNum(n("processing_plants"))], ["Processing batches", fmtNum(n("batches"))],
      ["Packaged products", fmtNum(n("packages"))], ["QR scans", fmtNum(n("qr_scans"))],
      ["Pending verifications", fmtNum(n("pending_verifications")), `${n("pending_accounts")} accounts awaiting approval`, "warning"],
    ],
    field_officer: [
      ["Assigned farmers", fmtNum(n("farmers"))], ["Pending registrations", fmtNum(n("farmers_pending")), undefined, "warning"],
      ["Pending verifications", fmtNum(n("pending_verifications")), "Your submitted records", "warning"],
      ["Ponds", fmtNum(n("ponds"))], ["Active cultures", fmtNum(n("cultures_active")), undefined, "success"],
      ["Upcoming harvests (14 days)", fmtNum(n("upcoming_harvests"))], ["Completed cultures", fmtNum(n("cultures_completed"))],
      ["Harvest recorded", fmtKg(n("harvest_kg"))],
    ],
    verifier: [
      ["Pending verifications", fmtNum(n("pending_verifications")), undefined, "warning"], ["Farmers", fmtNum(n("farmers"))],
      ["Ponds", fmtNum(n("ponds"))], ["Active cultures", fmtNum(n("cultures_active"))],
    ],
    farmer: [
      ["Total ponds", fmtNum(n("ponds")), `${n("ponds_owned")} owned · ${n("ponds_leased")} leased`],
      ["Active ponds", fmtNum(n("ponds_active"))], ["Active crops", fmtNum(n("cultures_active")), undefined, "success"],
      ["Total harvest", fmtKg(n("harvest_kg"))], ["Quantity sold", fmtKg(n("procured_kg"))],
      ["Total earnings", fmtInr(n("procured_value")), `${fmtInr(n("amount_paid"))} received`, "success"],
      ["Pending payments", fmtInr(n("payments_pending")), undefined, "warning"],
    ],
    buyer: [
      ["Procured", fmtKg(n("procured_kg"))], ["Purchase value", fmtInr(n("procured_value"))],
      ["Payments pending", fmtInr(n("payments_pending")), undefined, "warning"], ["Incoming lots", fmtNum(n("incoming_lots"))],
      ["Processing batches", fmtNum(n("batches"))], ["Packaged products", fmtNum(n("packages"))], ["QR scans", fmtNum(n("qr_scans"))],
    ],
    plant_manager: [
      ["Incoming lots", fmtNum(n("incoming_lots"))], ["Lots awaiting processing", fmtNum(n("lots_unprocessed")), undefined, "warning"],
      ["Processing batches", fmtNum(n("batches")), `${n("batches_in_progress")} in progress`], ["Processed", fmtKg(n("processed_kg"))],
      ["Rejected + wastage", fmtKg(n("plant_rejected_kg")), undefined, "destructive"], ["Packages / QR codes", fmtNum(n("packages"))],
      ["QR scans", fmtNum(n("qr_scans"))],
    ],
  };
  stats.admin = stats.super_admin;
  stats.procurement_staff = stats.buyer;

  const speciesRows = ((species.data ?? []) as { species: string; harvest_kg: number; cultures: number }[])
    .map((r) => ({ name: speciesLabel(r.species).replace(/\s*\(.*\)/, ""), kg: Number(r.harvest_kg), cultures: Number(r.cultures) }));
  const districtRows = ((districts.data ?? []) as { district: string; farmers: number; ponds: number; harvest_kg: number }[])
    .map((r) => ({ name: r.district, farmers: Number(r.farmers), ponds: Number(r.ponds), kg: Number(r.harvest_kg) }));
  const orgRows = ((orgs.data ?? []) as { name: string; procured_kg: number; processed_kg: number }[])
    .map((r) => ({ name: r.name.replace(/\s*\(Demo\)/, ""), kg: Number(r.procured_kg) + Number(r.processed_kg) }))
    .filter((r) => r.kg > 0);

  return (
    <>
      <PageHeader
        title={`Welcome, ${session.profile.full_name.split(" ")[0]}`}
        description={`${ROLE_LABELS[role]}${session.profile.organization ? ` · ${session.profile.organization.name}` : ""} — figures below cover only the records you are allowed to see.`}
      />
      {sp.denied && (
        <p className="mb-4 flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          <CircleAlert className="size-4" /> You do not have access to that page.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(stats[role] ?? []).map(([label, value, hint, accent]) => (
          <StatCard key={label} label={label} value={value} hint={hint} accent={accent} />
        ))}
      </div>

      {staff && (n("pending_verifications") > 0 || n("pending_accounts") > 0) && (
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {n("pending_accounts") > 0 && <Link className="text-primary hover:underline" href="/users?status=pending">Review {n("pending_accounts")} pending account(s) →</Link>}
          {n("pending_verifications") > 0 && <Link className="text-primary hover:underline" href="/verifications">Open verification queue →</Link>}
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {role !== "verifier" && (
          <Card>
            <CardHeader>
              <CardTitle>Harvest and procurement by month</CardTitle>
              <CardDescription>Kilograms, last 12 months</CardDescription>
            </CardHeader>
            <CardContent>
              <ColumnChart data={months} x="label" unit="kg"
                series={[{ key: "harvest_kg", label: "Harvested" }, { key: "procured_kg", label: "Procured" }]} />
            </CardContent>
          </Card>
        )}
        {(staff || role === "plant_manager" || role === "buyer" || role === "procurement_staff") && (
          <Card>
            <CardHeader><CardTitle>Processing volume</CardTitle><CardDescription>Processed weight (kg) by month</CardDescription></CardHeader>
            <CardContent><TrendChart data={months} x="label" y="processed_kg" name="Processed" unit="kg" /></CardContent>
          </Card>
        )}
        {(staff || role === "field_officer") && (
          <Card>
            <CardHeader><CardTitle>Registrations</CardTitle><CardDescription>New farmers per month</CardDescription></CardHeader>
            <CardContent><TrendChart data={months} x="label" y="farmers" name="Farmers registered" /></CardContent>
          </Card>
        )}
        {speciesRows.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Species distribution</CardTitle><CardDescription>Harvested kilograms by species</CardDescription></CardHeader>
            <CardContent><RankChart data={speciesRows} label="name" value="kg" unit="kg" /></CardContent>
          </Card>
        )}
        {districtRows.length > 0 && (
          <Card>
            <CardHeader><CardTitle>District-wise farming activity</CardTitle><CardDescription>Registered farmers per district</CardDescription></CardHeader>
            <CardContent><RankChart data={districtRows} label="name" value="farmers" /></CardContent>
          </Card>
        )}
        {orgRows.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Organization performance</CardTitle><CardDescription>Procured + processed kilograms</CardDescription></CardHeader>
            <CardContent><RankChart data={orgRows} label="name" value="kg" unit="kg" /></CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
