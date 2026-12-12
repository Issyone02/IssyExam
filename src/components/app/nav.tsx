"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type IconName = "home" | "book" | "file" | "key" | "shield" | "clip" | "user";

const BASE_ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/courses", label: "Courses", icon: "book" },
  { href: "/materials", label: "Materials", icon: "file" },
  { href: "/exams", label: "Exams", icon: "clip" },
  { href: "/access", label: "Access", icon: "key" },
];
const ADMIN_ITEM = { href: "/admin", label: "Admin", icon: "shield" as IconName };

function itemsFor(isAdmin: boolean) {
  return isAdmin ? [...BASE_ITEMS, ADMIN_ITEM] : BASE_ITEMS;
}

function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "home" && (
        <>
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5 10v10h14V10" />
        </>
      )}
      {name === "book" && (
        <>
          <path d="M4 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4Z" />
          <path d="M20 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7Z" />
        </>
      )}
      {name === "file" && (
        <>
          <path d="M7 3h7l5 5v13H7Z" />
          <path d="M14 3v5h5" />
        </>
      )}
      {name === "key" && (
        <>
          <circle cx="8" cy="15" r="4" />
          <path d="M11 12 20 3" />
          <path d="m16 7 3 3" />
        </>
      )}
      {name === "shield" && <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z" />}
      {name === "clip" && (
        <>
          <rect x="6" y="4" width="12" height="17" rx="2" />
          <path d="M9 3h6v4H9z" />
          <path d="M9 12h6M9 16h4" />
        </>
      )}
      {name === "user" && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
        </>
      )}
    </svg>
  );
}

function useIsActive() {
  const pathname = usePathname() ?? "";
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const isActive = useIsActive();
  return (
    <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
      {itemsFor(isAdmin).map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className={active ? "text-lime" : "text-slate-400"}>
              <Icon name={item.icon} />
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const isActive = useIsActive();
  const items = itemsFor(isAdmin);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
              active ? "text-brand-indigo" : "text-slate-500"
            }`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}