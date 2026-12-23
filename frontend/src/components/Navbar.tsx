"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Compass,
  Home,
  LogOut,
  Map,
  Menu,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { clearAuth, getStoredUser } from "@/lib/auth";
import { signOutFirebase } from "@/lib/firebase";
import { DemoModeBadge } from "@/components/DemoModeBadge";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { User } from "@/types";

interface NavbarProps {
  isDemoMode?: boolean;
}

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/planner", label: "Planner", icon: Compass },
  { href: "/trips", label: "My Trips", icon: Map },
  { href: "/preferences", label: "Preferences", icon: SlidersHorizontal },
];

export function Navbar({ isDemoMode }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [detectedDemo, setDetectedDemo] = useState<boolean>(false);
  const [routingMode, setRoutingMode] = useState<string>("osm-osrm-live");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tempC, setTempC] = useState<number | null>(null);
  const [showNotice, setShowNotice] = useState(false);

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

  // Fetch live current temperature from Open-Meteo (defaulting to Hyderabad/India if geolocation unavailable)
  useEffect(() => {
    let cancelled = false;
    function loadTemp(lat: number, lng: number) {
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m`
      )
        .then((r) => r.json())
        .then((d) => {
          const val = d?.current?.temperature_2m;
          if (!cancelled && typeof val === "number") {
            setTempC(Math.round(val));
          }
        })
        .catch(() => {});
    }
    loadTemp(17.385, 78.4867);
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => loadTemp(pos.coords.latitude, pos.coords.longitude),
        () => {},
        { timeout: 3500 }
      );
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveDemo = typeof isDemoMode === "boolean" ? isDemoMode : detectedDemo;

  function handleLogout() {
    clearAuth();
    void signOutFirebase();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/88 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/88">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <SaarthiLogo />
          <div className="hidden xl:block">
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
        </div>

        {/* Desktop center pill nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-sky-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-brand-600" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {/* Live weather pill matching reference screenshot */}
          {tempC !== null && (
            <span
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 text-xs font-extrabold text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              title="Live local temperature (Open-Meteo)"
            >
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              {tempC}°C
            </span>
          )}

          {/* Bell notification icon with popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotice((v) => !v)}
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-800" />
            </button>
            {showNotice && (
              <div className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <p className="font-extrabold text-slate-900 dark:text-white">Live Status</p>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                  Real-time OpenStreetMap routing, live Open-Meteo weather, and 24 Indian road-trip
                  corridors are ready.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNotice(false)}
                  className="mt-2.5 text-[11px] font-bold text-brand-600 hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {user ? (
            <>
              <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">
                  {user.full_name.charAt(0).toUpperCase()}
                </span>
                {user.full_name.split(" ")[0]}
              </span>
              <button
                onClick={handleLogout}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/login"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:bg-brand-700"
              >
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 md:hidden dark:border-slate-700 dark:text-slate-300"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
                    active ? "bg-brand-600 text-white" : "text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
