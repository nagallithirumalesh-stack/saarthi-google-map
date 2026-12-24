"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CloudSun,
  Compass,
  Home,
  LogIn,
  LogOut,
  Map,
  Menu,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { clearAuth, getStoredUser } from "@/lib/auth";
import { isFirebaseConfigured, signOutFirebase } from "@/lib/firebase";
import type { User } from "@/types";
import { DemoModeBadge } from "@/components/DemoModeBadge";
import { SaarthiLogo } from "@/components/SaarthiLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { fetchOpenMeteoBatch, wmoCondition, type LiveAlert } from "@/lib/weather";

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
  const [detectedDemo, setDetectedDemo] = useState<boolean>(false);
  const [routingMode, setRoutingMode] = useState<string>("osm-osrm-live");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tempC, setTempC] = useState<number | null>(null);
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, [pathname]);

  async function handleSignOut() {
    clearAuth();
    await signOutFirebase();
    setCurrentUser(null);
    setShowAccountMenu(false);
  }

  useEffect(() => {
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
      .catch(() => {
        if (isFirebaseConfigured) {
          setRoutingMode("firebase-serverless");
          setDetectedDemo(false);
        } else {
          setDetectedDemo(true);
        }
      });
  }, [isDemoMode, pathname]);

  // Fetch live local weather + highway corridor alerts directly from Open-Meteo
  useEffect(() => {
    let cancelled = false;

    async function loadWeatherAndAlerts(lat: number, lng: number, localLabel: string) {
      try {
        const [local, goa, munnar] = await fetchOpenMeteoBatch([
          { lat, lng },
          { lat: 15.2993, lng: 74.124 },
          { lat: 10.0889, lng: 77.0595 },
        ]);
        if (cancelled) return;

        const nextAlerts: LiveAlert[] = [];
        if (local) {
          setTempC(local.temperature_c);
          if (local.rain_pct >= 40) {
            nextAlerts.push({
              id: "local-rain",
              tone: "warning",
              title: `${localLabel}: ${local.rain_pct}% rain chance`,
              detail: `${wmoCondition(local.weather_code)} · Pack rain gear & allow extra highway braking time.`,
            });
          } else if (local.wind_kmh >= 25) {
            nextAlerts.push({
              id: "local-wind",
              tone: "warning",
              title: `${localLabel}: Breezy (${local.wind_kmh} km/h)`,
              detail: "Strong crosswinds possible on open expressways and ghat roads.",
            });
          } else {
            nextAlerts.push({
              id: "local-ok",
              tone: "ok",
              title: `${localLabel}: ${local.temperature_c}°C · ${wmoCondition(local.weather_code)}`,
              detail: `${local.rain_pct}% rain chance · Good road conditions for departure.`,
            });
          }
        }

        if (goa && goa.rain_pct >= 40) {
          nextAlerts.push({
            id: "goa-rain",
            tone: "warning",
            title: `Goa Coast: ${goa.rain_pct}% rain today`,
            detail: `${goa.temperature_c}°C · ${wmoCondition(goa.weather_code)} along coastal highways.`,
          });
        } else if (goa) {
          nextAlerts.push({
            id: "goa-live",
            tone: "info",
            title: `Goa: ${goa.temperature_c}°C · ${wmoCondition(goa.weather_code)}`,
            detail: `Live coastal reading (${goa.wind_kmh} km/h wind).`,
          });
        }

        if (munnar && (munnar.rain_pct >= 40 || munnar.temperature_c <= 18)) {
          nextAlerts.push({
            id: "munnar-advisory",
            tone: munnar.rain_pct >= 40 ? "warning" : "info",
            title: `Munnar Hills: ${munnar.temperature_c}°C · ${munnar.rain_pct}% rain`,
            detail: `${wmoCondition(munnar.weather_code)} — cool hill-station driving ahead.`,
          });
        }

        if (nextAlerts.length > 0) {
          setAlerts(nextAlerts);
          setUnreadAlerts(true);
        }
      } catch {
        // Keep clean empty fallback without console noise
      }
    }

    void loadWeatherAndAlerts(17.385, 78.4867, "Hyderabad");
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => void loadWeatherAndAlerts(pos.coords.latitude, pos.coords.longitude, "Near you"),
        () => {},
        { timeout: 3500 }
      );
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveDemo = typeof isDemoMode === "boolean" ? isDemoMode : detectedDemo;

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
                  ? "Demo Mode"
                  : routingMode === "google-maps-live"
                  ? "Google Maps"
                  : routingMode === "firebase-serverless"
                  ? "Serverless Live"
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

          {/* Bell notification icon with live Open-Meteo weather & road alerts */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotice((v) => !v);
                setUnreadAlerts(false);
              }}
              aria-label="Live travel alerts"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Bell className="h-4 w-4" />
              {unreadAlerts && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-800" />
              )}
            </button>
            {showNotice && (
              <div className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-2xl sm:w-80 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <p className="font-extrabold text-slate-900 dark:text-white">
                    Live Weather &amp; Route Alerts
                  </p>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Open-Meteo
                  </span>
                </div>

                {alerts.length === 0 ? (
                  <p className="mt-2.5 leading-relaxed text-slate-500 dark:text-slate-400">
                    Checking live highway weather across popular routes...
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`flex items-start gap-2 rounded-xl border p-2.5 ${
                          alert.tone === "warning"
                            ? "border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30"
                            : alert.tone === "ok"
                            ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                            : "border-brand-100 bg-brand-50/60 dark:border-brand-900 dark:bg-brand-950/30"
                        }`}
                      >
                        {alert.tone === "warning" ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        ) : alert.tone === "ok" ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <CloudSun className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white">{alert.title}</p>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                            {alert.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                  <Link
                    href="/planner"
                    onClick={() => setShowNotice(false)}
                    className="text-[11px] font-bold text-brand-600 hover:underline dark:text-sky-400"
                  >
                    Open Planner →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowNotice(false)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {/* Optional account pill — never blocks guest browsing */}
          {currentUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAccountMenu((v) => !v)}
                aria-label="Account menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-700"
                title={currentUser.full_name}
              >
                {(currentUser.full_name || "S").charAt(0).toUpperCase()}
              </button>
              {showAccountMenu && (
                <div className="animate-pop-in absolute right-0 top-11 z-50 w-56 rounded-2xl border border-slate-200 bg-white p-3 text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                  <p className="truncate font-extrabold text-slate-900 dark:text-white">
                    {currentUser.full_name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {currentUser.email}
                  </p>
                  <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <Link
                      href="/preferences"
                      onClick={() => setShowAccountMenu(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Preferences
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-600 sm:px-3.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
          )}

          {pathname !== "/" && pathname !== "/planner" && (
            <Link
              href="/planner"
              className="hidden rounded-full bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-glow transition hover:bg-brand-700 sm:inline-flex"
            >
              Plan Trip
            </Link>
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
