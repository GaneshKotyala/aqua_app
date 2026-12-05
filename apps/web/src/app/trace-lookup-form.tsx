"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

export function TraceLookupForm() {
  const router = useRouter();
  const [v, setV] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const raw = v.trim();
        if (!raw) return;
        const token = raw.includes("/traceability/") ? raw.split("/traceability/")[1].split(/[?#]/)[0] : raw;
        router.push(`/traceability/${encodeURIComponent(token)}`);
      }}
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Paste the QR link or code"
        className="h-10 flex-1 rounded-md bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
      />
      <button className="inline-flex h-10 items-center gap-2 rounded-md bg-[oklch(0.7_0.11_200)] px-4 text-sm font-medium text-[oklch(0.2_0.04_230)]">
        <Search className="size-4" /> Trace
      </button>
    </form>
  );
}
