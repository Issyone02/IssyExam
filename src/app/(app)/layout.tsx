import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Logo, LogoMark } from "@/components/brand/logo";
import { TopLoader } from "@/components/ui/top-loader";
import { BottomNav, SidebarNav } from "@/components/app/nav";

// Everything inside depends on who is logged in, so it is not prerendered.
   export const dynamic = "force-dynamic";

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "S"
  );
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();
  const displayName = profile?.full_name ?? user.email ?? "Student";
  const isAdmin = profile?.role === "admin";

  return (
    <div className="min-h-screen bg-paper">
      <TopLoader />
      {/* Desktop sidebar */}
      <aside className="dot-grid fixed inset-y-0 left-0 hidden w-64 flex-col bg-ink p-4 md:flex">
        <Logo variant="light" className="px-2 py-2" />
        <SidebarNav isAdmin={isAdmin} />
        <div className="mt-auto space-y-3 border-t border-white/10 pt-4">
          <Link
            href="/account"
            aria-label="Account settings"
            className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/10"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-indigo text-sm font-bold text-white">
              {initials(displayName)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-200">
                {displayName}
              </span>
              <span className="block text-xs text-slate-400">Profile, password & data</span>
            </span>
          </Link>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/dashboard" aria-label="IssyExam home">
          <LogoMark className="h-9 w-9" />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/account"
            aria-label="Account"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-indigo text-xs font-bold text-white"
          >
            {initials(displayName)}
          </Link>
        </div>
      </header>

      <main className="md:pl-64">
        <div className="mx-auto max-w-5xl p-4 pb-24 md:p-8">{children}</div>
      </main>
      <BottomNav isAdmin={isAdmin} />
    </div>
  );
}