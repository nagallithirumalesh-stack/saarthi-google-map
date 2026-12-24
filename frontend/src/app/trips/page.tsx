"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  IndianRupee,
  Plus,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  deleteTripFromFirestore,
  fetchTripsFromFirestore,
  syncTripToFirestore,
} from "@/lib/firestore";
import { loadLocalTrips, removeLocalTrip, saveLocalTrips, upsertLocalTrip } from "@/lib/localStore";
import { getCorridorImage } from "@/lib/media";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { DemoModeBadge } from "@/components/DemoModeBadge";
import { TripsGridSkeleton } from "@/components/Skeletons";
import { EmptyTripsIllustration } from "@/components/TravelIllustrations";
import type { Trip } from "@/types";

export default function TripsPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");

  useEffect(() => {
    // 0ms instant paint from localStorage, then sync from Cloud Firestore and/or FastAPI
    const local = loadLocalTrips();
    setTrips(local);
    setLoading(false);

    const mergeAndSave = (remote: Trip[]) => {
      if (remote.length === 0) return;
      const mergedMap = new globalThis.Map<number, Trip>();
      for (const t of [...remote, ...loadLocalTrips()]) {
        mergedMap.set(t.id, t);
      }
      const merged = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setTrips(merged);
      saveLocalTrips(merged);
    };

    fetchTripsFromFirestore()
      .then((fbTrips) => {
        if (fbTrips) mergeAndSave(fbTrips);
      })
      .catch(() => {});

    api
      .listTrips()
      .then((remote) => mergeAndSave(remote))
      .catch(() => {});
  }, []);

  async function handleSaveRename(id: number) {
    if (editTitle.trim().length < 2) return;
    const nextTitle = editTitle.trim();
    const target = trips.find((t) => t.id === id);
    if (target) {
      const updated = { ...target, title: nextTitle, updated_at: new Date().toISOString() };
      setTrips(upsertLocalTrip(updated));
      void syncTripToFirestore(updated);
    }
    setEditingId(null);
    setError(null);
    api.updateTrip(id, { title: nextTitle }).catch(() => {});
  }

  async function handleDelete(id: number) {
    setTrips(removeLocalTrip(id));
    setError(null);
    void deleteTripFromFirestore(id);
    api.deleteTrip(id).catch(() => {});
  }

  return (
    <AuthGuard>
      <AppShell title="My Trips">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                My Trips
              </h1>
              <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                Reopen saved plans, rename itineraries, or remove old drafts — synced instantly.
              </p>
            </div>
            <Link
              href="/planner"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              New Trip Plan
            </Link>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <TripsGridSkeleton />
          ) : trips.length === 0 ? (
            <div className="animate-fade-up mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center sm:p-12 dark:border-slate-700 dark:bg-slate-800/50">
              <EmptyTripsIllustration className="mx-auto h-36 w-52" />
              <h2 className="mt-2 text-base font-extrabold text-slate-800 dark:text-white">
                No saved trips yet
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Generate your first itinerary in the Saarthi Planner and click Save Trip.
              </p>
              <Link
                href="/planner"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-glow transition hover:-translate-y-0.5 hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" />
                Open Planner
              </Link>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {trips.map((trip, idx) => (
                <article
                  key={trip.id}
                  style={{ animationDelay: `${Math.min(idx * 55, 280)}ms` }}
                  className="animate-fade-up card-interactive overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:border-brand-300 hover:shadow-card dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="relative h-36 w-full overflow-hidden">
                    <img
                      src={getCorridorImage(trip.origin, trip.destination)}
                      alt={trip.title}
                      className="h-full w-full object-cover"
                    />
                    {trip.is_demo_mode && (
                      <div className="absolute right-2.5 top-2.5">
                        <DemoModeBadge compact />
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    {editingId === trip.id ? (
                      <div className="flex gap-1.5">
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-brand-500"
                        />
                        <button
                          onClick={() => void handleSaveRename(trip.id)}
                          className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {trip.origin} → {trip.destination}
                      </h2>
                    )}
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Calendar className="h-3.5 w-3.5" />
                      {trip.duration_days} {trip.duration_days === 1 ? "Day" : "Days"}
                      <span>•</span>
                      <span className="inline-flex items-center font-semibold text-slate-700 dark:text-slate-200">
                        <IndianRupee className="h-3 w-3" />
                        {Math.round(trip.budget_estimate).toLocaleString("en-IN")}
                      </span>
                    </p>

                    <div className="mt-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Ready to Go
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <Link
                        href={`/planner?tripId=${trip.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-brand-50 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-600 hover:text-white dark:bg-slate-700 dark:text-sky-300"
                      >
                        View Details <ExternalLink className="h-3 w-3" />
                      </Link>
                      <button
                        onClick={() => {
                          setEditingId(trip.id);
                          setEditTitle(trip.title);
                        }}
                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-600"
                        title="Rename"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => void handleDelete(trip.id)}
                        className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-600"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}
