import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="oklch(0.52 0.11 210)" />
      <path d="M6 19c3-3 6-3 9 0s6 3 9 0 4-2 4-2" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M6 13c3-3 6-3 9 0s6 3 9 0 4-2 4-2" fill="none" stroke="oklch(0.85 0.08 190)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <BrandMark />
      <span className={cn("text-lg font-semibold tracking-tight", light ? "text-white" : "text-foreground")}>
        Aqua<span className="text-[oklch(0.7_0.11_200)]">Origin</span>
      </span>
    </span>
  );
}
