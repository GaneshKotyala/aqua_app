import { FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { can, requireUser } from "@/lib/auth";
import type { AppRole } from "@/lib/roles";

export const metadata = { title: "Reports & exports" };

const EXPORTS: { type: string; title: string; text: string; roles: AppRole[]; dated?: boolean; perm?: string }[] = [
  { type: "farmers", title: "Farmers", text: "Registered farmers and verification status", roles: ["super_admin", "admin", "field_officer"] },
  { type: "ponds", title: "Ponds", text: "Ponds with GPS, area and tenure", roles: ["super_admin", "admin", "field_officer"] },
  { type: "cultures", title: "Cultures", text: "Cultivation cycles and lifecycle dates", roles: ["super_admin", "admin", "field_officer"] },
  { type: "harvests", title: "Harvests", text: "Harvest quantities and grades", roles: ["super_admin", "admin", "field_officer"], dated: true },
  { type: "procurements", title: "Procurements", text: "Purchases, prices and payment status", roles: ["super_admin", "admin", "buyer", "procurement_staff", "plant_manager"], dated: true },
  { type: "lots", title: "Incoming lots", text: "Plant intake with source procurements", roles: ["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"], dated: true },
  { type: "batches", title: "Processing batches", text: "Batches with source lots, yields and wastage", roles: ["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"], dated: true },
  { type: "packages", title: "Packages & QR links", text: "Every package with its public traceability URL", roles: ["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"] },
  { type: "audit", title: "Audit log", text: "All data changes (metadata only)", roles: ["super_admin", "admin"], perm: "view_audit_log" },
];

export default async function ReportsPage() {
  const session = await requireUser(["super_admin", "admin", "plant_manager", "buyer", "procurement_staff", "field_officer"]);
  const list = EXPORTS.filter((e) => e.roles.includes(session.profile.role) && (!e.perm || can(session, e.perm)));
  return (
    <>
      <PageHeader title="Reports & exports"
        description="CSV files open directly in Excel. Exports contain only the records you are allowed to see. For a PDF traceability report, open Trace lookup and use Print → Save as PDF." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((e) => (
          <Card key={e.type}>
            <CardHeader><CardTitle className="flex items-center gap-2"><FileSpreadsheet className="size-4 text-primary" /> {e.title}</CardTitle><CardDescription>{e.text}</CardDescription></CardHeader>
            <CardContent>
              <form action="/api/export" method="get" className="grid gap-3">
                <input type="hidden" name="type" value={e.type} />
                {e.dated && (
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="From"><Input type="date" name="from" /></Field>
                    <Field label="To"><Input type="date" name="to" /></Field>
                  </div>
                )}
                <button className={buttonVariants({ variant: "outline", size: "sm", className: "justify-self-start" })}>Download CSV</button>
              </form>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
