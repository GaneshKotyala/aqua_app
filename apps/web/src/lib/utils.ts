import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const kgFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("en-IN");

export const fmtKg = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === "" ? "—" : `${kgFmt.format(Number(v))} kg`;
export const fmtInr = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === "" ? "—" : inrFmt.format(Number(v));
export const fmtNum = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === "" ? "—" : numFmt.format(Number(v));

export function fmtDate(v: string | Date | null | undefined) {
  if (!v) return "—";
  const d = typeof v === "string" ? new Date(v.length === 10 ? `${v}T00:00:00` : v) : v;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(v: string | null | undefined) {
  if (!v) return "—";
  return new Date(v).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export const humanize = (s: string | null | undefined) =>
  s ? s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—";

export const today = () => new Date().toISOString().slice(0, 10);

/** Turn a Supabase/Postgres error into a message that is safe and useful to show. */
export function dbErrorMessage(err: { message?: string; code?: string } | null | undefined): string {
  if (!err) return "Unknown error";
  const m = err.message ?? "Request failed";
  if (err.code === "42501" && /row-level security/i.test(m)) return "You do not have permission to perform this action.";
  if (err.code === "23505") return "A record with these details already exists.";
  if (err.code === "23503") return "A referenced record does not exist or is not accessible.";
  return m.replace(/^ERROR:\s*/, "");
}
