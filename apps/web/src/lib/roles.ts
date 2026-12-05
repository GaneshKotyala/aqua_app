export type AppRole =
  | "super_admin"
  | "admin"
  | "field_officer"
  | "verifier"
  | "farmer"
  | "buyer"
  | "procurement_staff"
  | "plant_manager";

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  field_officer: "Field Officer",
  verifier: "Verification Officer",
  farmer: "Farmer",
  buyer: "Buyer / Exporter",
  procurement_staff: "Procurement Staff",
  plant_manager: "Processing Plant Manager",
};

export const ALL_ROLES = Object.keys(ROLE_LABELS) as AppRole[];

/** Roles that may self-register. Everything else is created/approved by an administrator. */
export const SELF_REGISTER_ROLES: AppRole[] = ["farmer", "field_officer"];

/** Roles that require an organization. */
export const ORG_ROLES: AppRole[] = ["buyer", "procurement_staff", "plant_manager"];

export const ORG_TYPES = ["platform", "buyer", "exporter", "processing_plant", "procurement_company", "field_agency"] as const;

export const SPECIES = [
  { value: "vannamei", label: "Vannamei shrimp (L. vannamei)" },
  { value: "black_tiger", label: "Black tiger shrimp (P. monodon)" },
  { value: "scampi", label: "Freshwater scampi (M. rosenbergii)" },
  { value: "fish_rohu", label: "Fish – Rohu" },
  { value: "fish_catla", label: "Fish – Catla" },
  { value: "fish_pangasius", label: "Fish – Pangasius" },
  { value: "fish_tilapia", label: "Fish – Tilapia" },
  { value: "fish_seabass", label: "Fish – Seabass" },
  { value: "other", label: "Other" },
];

export const speciesLabel = (v: string | null | undefined) =>
  SPECIES.find((s) => s.value === v)?.label ?? (v ? v.replace(/_/g, " ") : "—");

export const PRODUCT_FORMS = [
  { value: "head_on", label: "Head-on shrimp" },
  { value: "head_on_frozen", label: "Head-on, frozen" },
  { value: "headless", label: "Headless shell-on (HLSO)" },
  { value: "peeled", label: "Peeled undeveined (PUD)" },
  { value: "pd", label: "Peeled & deveined (PD)" },
  { value: "pd_iqf", label: "Peeled & deveined, IQF" },
  { value: "pdto", label: "Peeled, deveined, tail-on (PDTO)" },
  { value: "cooked", label: "Cooked" },
  { value: "frozen_block", label: "Block frozen" },
  { value: "fish_whole", label: "Fish – whole" },
  { value: "fish_fillet", label: "Fish – fillet" },
  { value: "other", label: "Other seafood product" },
];

export const productFormLabel = (v: string | null | undefined) =>
  PRODUCT_FORMS.find((s) => s.value === v)?.label ?? (v ? v.replace(/_/g, " ") : "—");

export const CULTURE_EVENT_TYPES: { value: string; label: string; stage: "initial" | "mid" | "final" | "other"; inspection?: boolean }[] = [
  { value: "pond_preparation", label: "Pond preparation", stage: "initial" },
  { value: "water_preparation", label: "Water preparation", stage: "initial" },
  { value: "seed_stocking", label: "Seed stocking", stage: "initial", inspection: true },
  { value: "water_quality", label: "Water quality observation", stage: "mid" },
  { value: "growth_sampling", label: "Growth sampling", stage: "mid" },
  { value: "feed", label: "Feed record", stage: "mid" },
  { value: "mortality", label: "Mortality record", stage: "mid" },
  { value: "health", label: "Health observation", stage: "mid" },
  { value: "inspection", label: "Field inspection", stage: "mid", inspection: true },
  { value: "final_inspection", label: "Final inspection", stage: "final", inspection: true },
  { value: "harvest_readiness", label: "Harvest readiness", stage: "final" },
  { value: "note", label: "Note", stage: "other" },
];

export const ANDHRA_DISTRICTS = [
  "Alluri Sitharama Raju", "Anakapalli", "Anantapur", "Annamayya", "Bapatla", "Chittoor", "Dr. B.R. Ambedkar Konaseema",
  "East Godavari", "Eluru", "Guntur", "Kakinada", "Krishna", "Kurnool", "Nandyal", "NTR", "Palnadu", "Parvathipuram Manyam",
  "Prakasam", "Nellore", "Sri Sathya Sai", "Srikakulam", "Tirupati", "Visakhapatnam",
  "Vizianagaram", "West Godavari", "YSR Kadapa",
];
