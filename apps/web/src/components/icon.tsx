import {
  Building2, Factory, FileSpreadsheet, Fish, House, KeyRound, LayoutDashboard, PackageSearch, QrCode,
  ScrollText, Settings, ShieldCheck, Sprout, Truck, UserCheck, Users, Warehouse, Waves, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Building2, Factory, FileSpreadsheet, Fish, Home: House, KeyRound, LayoutDashboard, PackageSearch, QrCode,
  ScrollText, Settings, ShieldCheck, Sprout, Truck, UserCheck, Users, Warehouse, Waves,
};

export function NavIcon({ name, className }: { name: string; className?: string }) {
  const I = ICONS[name] ?? LayoutDashboard;
  return <I className={className} />;
}
