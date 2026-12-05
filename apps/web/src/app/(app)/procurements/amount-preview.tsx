"use client";
import { useEffect, useState } from "react";

/** Live "quantity x price" total and remaining-balance check inside the procurement form. */
export function AmountPreview({ available }: { available: Record<string, number> }) {
  const [v, setV] = useState({ q: 0, p: 0, h: "" });
  useEffect(() => {
    const form = document.getElementById("procurement-form") as HTMLFormElement | null;
    if (!form) return;
    const read = () => setV({
      q: Number((form.elements.namedItem("quantity_kg") as HTMLInputElement)?.value || 0),
      p: Number((form.elements.namedItem("price_per_kg") as HTMLInputElement)?.value || 0),
      h: (form.elements.namedItem("harvest_id") as HTMLSelectElement)?.value ?? "",
    });
    read();
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => { form.removeEventListener("input", read); form.removeEventListener("change", read); };
  }, []);
  const avail = available[v.h];
  const over = avail !== undefined && v.q > avail;
  return (
    <div className="grid gap-1 rounded-lg bg-muted/50 px-4 py-3 text-sm sm:grid-cols-3">
      <p>Available: <b>{avail !== undefined ? `${avail.toLocaleString("en-IN")} kg` : "—"}</b></p>
      <p className={over ? "font-medium text-destructive" : ""}>Quantity: <b>{v.q.toLocaleString("en-IN")} kg</b>{over && " (exceeds available)"}</p>
      <p>Total amount: <b>{(v.q * v.p).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 })}</b></p>
    </div>
  );
}
