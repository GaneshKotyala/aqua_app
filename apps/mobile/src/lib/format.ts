const kg = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export const fmtKg = (v: unknown) => (v === null || v === undefined ? "—" : `${kg.format(Number(v))} kg`);
export const fmtInr = (v: unknown) => (v === null || v === undefined ? "—" : inr.format(Number(v)));
export const fmtDate = (v?: string | null) =>
  v ? new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const humanize = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—");
export const today = () => new Date().toISOString().slice(0, 10);

export const SPECIES = [
  { value: "vannamei", label: "Vannamei shrimp" },
  { value: "black_tiger", label: "Black tiger shrimp" },
  { value: "scampi", label: "Freshwater scampi" },
  { value: "fish_rohu", label: "Fish – Rohu" },
  { value: "fish_catla", label: "Fish – Catla" },
  { value: "fish_pangasius", label: "Fish – Pangasius" },
  { value: "fish_tilapia", label: "Fish – Tilapia" },
  { value: "other", label: "Other" },
];
export const speciesLabel = (v?: string | null) => SPECIES.find((s) => s.value === v)?.label ?? humanize(v);

export const EVENT_TYPES = [
  { value: "pond_preparation", label: "Pond preparation", stage: "initial" },
  { value: "water_preparation", label: "Water preparation", stage: "initial" },
  { value: "seed_stocking", label: "Seed stocking", stage: "initial", inspection: true },
  { value: "water_quality", label: "Water quality", stage: "mid" },
  { value: "growth_sampling", label: "Growth sampling", stage: "mid" },
  { value: "feed", label: "Feed record", stage: "mid" },
  { value: "mortality", label: "Mortality", stage: "mid" },
  { value: "health", label: "Health observation", stage: "mid" },
  { value: "inspection", label: "Field inspection", stage: "mid", inspection: true },
  { value: "final_inspection", label: "Final inspection", stage: "final", inspection: true },
  { value: "harvest_readiness", label: "Harvest readiness", stage: "final" },
  { value: "note", label: "Note", stage: "other" },
] as const;

export const EVENT_FIELDS: Record<string, { key: string; label: string; numeric?: boolean }[]> = {
  pond_preparation: [{ key: "method", label: "Method" }, { key: "lime_kg", label: "Lime (kg)", numeric: true }],
  water_preparation: [{ key: "salinity_ppt", label: "Salinity (ppt)", numeric: true }, { key: "ph", label: "pH", numeric: true }],
  seed_stocking: [{ key: "pl_stage", label: "PL stage" }, { key: "seed_count", label: "Seed count", numeric: true }],
  water_quality: [
    { key: "ph", label: "pH", numeric: true }, { key: "do_mg_l", label: "DO (mg/L)", numeric: true },
    { key: "salinity_ppt", label: "Salinity (ppt)", numeric: true }, { key: "temperature_c", label: "Temp (°C)", numeric: true },
  ],
  growth_sampling: [{ key: "abw_g", label: "Avg body weight (g)", numeric: true }, { key: "survival_pct", label: "Survival (%)", numeric: true }],
  feed: [{ key: "brand", label: "Feed brand" }, { key: "quantity_kg", label: "Quantity (kg)", numeric: true }, { key: "fcr", label: "FCR", numeric: true }],
  mortality: [{ key: "estimated_count", label: "Estimated count", numeric: true }, { key: "cause", label: "Suspected cause" }],
  health: [{ key: "observation", label: "Observation" }, { key: "treatment", label: "Treatment" }],
  inspection: [{ key: "health", label: "Overall health" }],
  final_inspection: [{ key: "abw_g", label: "Avg body weight (g)", numeric: true }, { key: "health", label: "Health" }],
  harvest_readiness: [{ key: "estimated_harvest_kg", label: "Estimated harvest (kg)", numeric: true }],
  note: [],
};

export const DISTRICTS = ["East Godavari", "West Godavari", "Eluru", "Kakinada", "Dr. B.R. Ambedkar Konaseema", "Krishna", "NTR", "Guntur", "Bapatla", "Prakasam", "Nellore", "Srikakulam", "Vizianagaram", "Visakhapatnam", "Anakapalli"];

export function timeAgo(v?: string | null) {
  if (!v) return "";
  const d = new Date(v.length === 10 ? `${v}T12:00:00` : v).getTime();
  const days = Math.round((Date.now() - d) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const m = Math.round(days / 30);
  return m < 12 ? `${m} month${m > 1 ? "s" : ""} ago` : fmtDate(v);
}
export const fmtShort = (v?: string | null) =>
  v ? new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—";
