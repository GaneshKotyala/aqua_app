import Link from "next/link";
import { LogOut, Menu } from "lucide-react";
import { Brand } from "@/components/brand";
import { NavIcon } from "@/components/icon";
import { NavLink } from "@/components/nav-link";
import { signOut } from "@/app/(auth)/actions";
import { can, type Session } from "@/lib/auth";
import { NAV } from "@/lib/nav";
import { ROLE_LABELS } from "@/lib/roles";

function SidebarNav({ session }: { session: Session }) {
  const role = session.profile.role;
  return (
    <nav className="grid gap-5">
      {NAV.map((group) => {
        const items = group.items.filter(
          (i) => (i.roles === "all" || i.roles.includes(role)) && (!i.permission || can(session, i.permission)),
        );
        if (!items.length) return null;
        return (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">{group.title}</p>
            <div className="grid gap-0.5">
              {items.map((i) => (
                <NavLink key={i.href} href={i.href}>
                  <NavIcon name={i.icon} className="size-4" />
                  {i.label}
                </NavLink>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const p = session.profile;
  const userBlock = (
    <div className="border-t border-white/10 p-4">
      <Link href="/profile" className="block rounded-md p-2 hover:bg-sidebar-active">
        <p className="truncate text-sm font-medium text-white">{p.full_name}</p>
        <p className="truncate text-xs text-sidebar-muted">
          {ROLE_LABELS[p.role]}{p.organization ? ` · ${p.organization.name}` : ""}
        </p>
      </Link>
      <form action={signOut}>
        <button className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-muted hover:bg-sidebar-active hover:text-white">
          <LogOut className="size-4" /> Sign out
        </button>
      </form>
    </div>
  );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="no-print hidden bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="px-5 py-5"><Link href="/dashboard"><Brand light /></Link></div>
        <div className="flex-1 overflow-y-auto px-3 pb-4"><SidebarNav session={session} /></div>
        {userBlock}
      </aside>

      {/* Mobile header with a no-JS disclosure menu */}
      <details className="no-print group bg-sidebar text-sidebar-foreground lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
          <Brand light />
          <Menu className="size-5" />
        </summary>
        <div className="px-3 pb-2"><SidebarNav session={session} /></div>
        {userBlock}
      </details>

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
