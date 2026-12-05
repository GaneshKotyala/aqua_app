"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = path === href || (href !== "/dashboard" && path.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
        active ? "bg-sidebar-active font-medium text-white" : "text-sidebar-foreground/85 hover:bg-sidebar-active/60 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}
