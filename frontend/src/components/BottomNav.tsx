"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, Compass, Home, SlidersHorizontal } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/planner", label: "Planner", icon: Compass },
  { href: "/trips", label: "Trips", icon: Briefcase },
  { href: "/preferences", label: "Profile", icon: SlidersHorizontal },
];

export function BottomNav() {
  const pathname = usePathname();

  if (pathname === "/login" || pathname === "/register") {
    return null;
  }

  return (
    <nav
      aria-label="Bottom Navigation"
      className="safe-bottom fixed left-1/2 z-40 w-[calc(100%-1rem)] max-w-md -translate-x-1/2 rounded-full border border-slate-200/90 bg-white/96 p-1 shadow-[0_12px_36px_rgba(15,23,42,0.14)] backdrop-blur-xl sm:p-1.5 lg:hidden dark:border-slate-700/80 dark:bg-slate-900/95"
    >
      <ul className="grid grid-cols-4 items-center gap-0.5 sm:gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] font-bold transition sm:min-h-[48px] sm:px-1.5 ${
                  active
                    ? "bg-brand-600 text-white shadow-glow"
                    : "text-slate-600 hover:bg-brand-50 hover:text-brand-600 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
