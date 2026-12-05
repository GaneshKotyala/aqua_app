import type { AppRole } from "./roles";

export type NavItem = { href: string; label: string; icon: string; roles: AppRole[] | "all"; permission?: string };
export type NavGroup = { title: string; items: NavItem[] };

const STAFF: AppRole[] = ["super_admin", "admin"];
const FARM_SIDE: AppRole[] = ["super_admin", "admin", "field_officer", "verifier"];
const SUPPLY: AppRole[] = ["super_admin", "admin", "buyer", "procurement_staff"];
const PLANT: AppRole[] = ["super_admin", "admin", "plant_manager", "buyer", "procurement_staff"];

export const NAV: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard", roles: "all" },
      { href: "/verifications", label: "Verification queue", icon: "ShieldCheck", roles: ["super_admin", "admin", "verifier"] },
    ],
  },
  {
    title: "Farms",
    items: [
      { href: "/farmers", label: "Farmers", icon: "Users", roles: FARM_SIDE },
      { href: "/my-farm", label: "My farm", icon: "Home", roles: ["farmer"] },
      { href: "/ponds", label: "Ponds & map", icon: "Waves", roles: [...FARM_SIDE, "farmer"] },
      { href: "/cultures", label: "Cultures", icon: "Sprout", roles: [...FARM_SIDE, "farmer"] },
      { href: "/harvests", label: "Harvests", icon: "Fish", roles: [...FARM_SIDE, "farmer"] },
    ],
  },
  {
    title: "Supply chain",
    items: [
      { href: "/available", label: "Available harvests", icon: "PackageSearch", roles: SUPPLY },
      { href: "/procurements", label: "Procurements", icon: "Truck", roles: [...SUPPLY, "plant_manager", "farmer", "field_officer"] },
      { href: "/lots", label: "Incoming lots", icon: "Warehouse", roles: PLANT },
      { href: "/batches", label: "Processing & packaging", icon: "Factory", roles: PLANT },
      { href: "/trace", label: "Trace lookup", icon: "QrCode", roles: [...STAFF, "plant_manager", "buyer", "procurement_staff", "verifier"] },
      { href: "/reports", label: "Reports & exports", icon: "FileSpreadsheet", roles: [...STAFF, "plant_manager", "buyer", "procurement_staff", "field_officer"] },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "/users", label: "Users & approvals", icon: "UserCheck", roles: STAFF, permission: "manage_users" },
      { href: "/organizations", label: "Organizations", icon: "Building2", roles: STAFF },
      { href: "/permissions", label: "Permissions", icon: "KeyRound", roles: ["super_admin"], permission: "manage_permissions" },
      { href: "/settings", label: "Platform settings", icon: "Settings", roles: STAFF, permission: "manage_settings" },
      { href: "/audit", label: "Audit log", icon: "ScrollText", roles: STAFF, permission: "view_audit_log" },
    ],
  },
];
