"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Compass,
  Home,
  LogOut,
  Map,
  Menu,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { clearAuth, getStoredUser } from "@/lib/auth";
import { signOutFirebase } from "@/lib/firebase";
import { DemoModeBadge } from "@/components/DemoModeBadge";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import type { User } from "@/types";

interface AppShellProps {
  title: string;
  isDemoMode?: boolean;
  children: React.ReactNode;
}

const sidebarItems = [
  { href: "/planner", label: "Planner", icon: Compass },
  { href: "/trips", label: "My Trips", icon: Map },
  { href: "/preferences", label: "Preferences", icon: SlidersHorizontal },
];

export function AppShell({ title, isDemoMode, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [detectedDemo, setDetectedDemo] = useState(false);
  const [routingMode, setRoutingMode] = useState<string>("osm-osrm-live");
  const [showDemoInfo, setShowDemoInfo] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setUser(getStoredUser());
    if (typeof isDemoMode === "boolean") {
      setDetectedDemo(isDemoMode);
      return;
    }
    api
      .health()
      .then((h) => {
        setRoutingMode(h.routing_mode || (h.is_demo_mode ? "demo-offline" : "google-maps-live"));
        setDetectedDemo(h.routing_mode === "demo-offline");
      })
      .catch(() => setDetectedDemo(true));
  }, [isDemoMode, pathname]);

  const effectiveDemo = typeof isDemoMode === "boolean" ? isDemoMode : detectedDemo;

  function handleLogout() {
    clearAuth();
    void signOutFirebase();
    router.push("/login");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-1">
          <SaarthiLogo size="md" href="/" />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1.5">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-brand-600 text-white shadow-glow"
                    : "text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom status mini card for Saarthi routing mode */}
      <div className="mt-6 rounded-2xl border border-brand-100 bg-gradient-to-b from-brand-50 to-white p-3.5 text-center shadow-sm dark:border-slate-700 dark:from-slate-800 dark:to-slate-900">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm dark:bg-slate-800">
          <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
            <path d="M4 16L13.5 12V31L4 35V16Z" fill="#22C55E" />
            <path d="M13.5 12L26.5 16V35L13.5 31V12Z" fill="#3B82F6" />
            <path d="M26.5 16L36 12V31L26.5 35V16Z" fill="#0EA5E9" />
            <path d="M20 4C16.1 4 13 7.1 13 11C13 16 20 23 20 23C20 23 27 16 27 11C27 7.1 23.9 4 20 4Z" fill="#EF4444" stroke="#fff" strokeWidth="1.5" />
            <circle cx="20" cy="11" r="2.8" fill="#fff" />
          </svg>
        </div>
        <p className="text-xs font-extrabold text-slate-900 dark:text-white">
          {effectiveDemo ? "Demo Mode" : "Production Live"}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {effectiveDemo
            ? "Offline sample data"
            : routingMode === "google-maps-live"
            ? "Google Maps API active"
            : "Live OSM + AI routing"}
        </p>
        <button
          type="button"
          onClick={() => setShowDemoInfo(true)}
          className="mt-2.5 w-full rounded-xl bg-brand-600 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
        >
          Learn More
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-[#f4f7fc] dark:bg-[#0b1120]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-slate-200/80 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 bg-white shadow-xl dark:bg-slate-900">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <Link
                href="/"
                className="shrink-0 text-slate-400 transition hover:text-brand-600"
                title="Home"
              >
                <Home className="h-4 w-4" />
              </Link>
              <span className="shrink-0 text-slate-300">/</span>
              <span className="truncate font-bold text-slate-800 dark:text-white">{title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block">
              <DemoModeBadge
                compact
                isLive={!effectiveDemo}
                label={
                  effectiveDemo
                    ? "Demo Mode — Simulated Map Data"
                    : routingMode === "google-maps-live"
                    ? "Live Google Maps"
                    : "Live OSM + AI"
                }
              />
            </div>
            <ThemeToggle />
            {user && (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                    {user.full_name.charAt(0).toUpperCase()}
                  </span>
                  {user.full_name.split(" ")[0]}
                </span>
                <button
                  onClick={handleLogout}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  title="Logout"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Logout</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3 pb-28 sm:p-6 sm:pb-28 lg:pb-6">{children}</main>
      </div>

      {/* Demo Mode Info Modal */}
      {showDemoInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                About Demo Mode
              </h2>
              <button
                onClick={() => setShowDemoInfo(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              When <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">GOOGLE_MAPS_API_KEY</code> is
              blank in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">backend/.env</code>,
              Saarthi automatically runs in zero-cost <strong>Demo Mode</strong> using verified
              offline Indian road-trip corridors:
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
              <li>• <strong>Tirupati → Bengaluru</strong> (252 km, heritage &amp; highway stops)</li>
              <li>• <strong>Bengaluru → Coorg</strong> (265 km, coffee estates &amp; hills)</li>
              <li>• <strong>Chennai → Pondicherry</strong> (155 km, East Coast Road &amp; cafés)</li>
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              Add a free Gemini API key or Google Maps API key anytime to enable live routing.
            </p>
            <button
              onClick={() => setShowDemoInfo(false)}
              className="mt-5 w-full rounded-xl bg-brand-600 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
