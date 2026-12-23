"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  IndianRupee,
  Loader2,
  Map,
  Plus,
  Trash2,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { getCorridorImage } from "@/lib/media";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { DemoModeBadge } from "@/components/DemoModeBadge";
import type { Trip } from "@/types";

export default function TripsPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");

  useEffect(() => {
    api
      .listTrips()
      .then((data) => setTrips(data))
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Could not fetch saved trips.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveRename(id: number) {
    if (editTitle.trim().length < 2) return;
    try {
      const updated = await api.updateTrip(id, { title: editTitle.trim() });
      setTrips((prev) => prev.map((t) => (t.id === id ? updated : t)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update trip.");
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteTrip(id);
      setTrips((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete trip.");
    }
  }

  return (
    <AuthGuard>
      <AppShell title="My Trips">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">My Trips</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Reopen saved road-trip plans, rename itineraries, or remove old drafts.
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
            <div className="mt-12 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading saved trips...
            </div>
          ) : trips.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-12 text-center dark:border-slate-700 dark:bg-slate-800/50">
              <Map className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 text-base font-bold text-slate-800 dark:text-white">
                No saved trips yet
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Generate your first itinerary in the AI Planner and click Save Trip.
              </p>
              <Link
                href="/planner"
                className="mt-5 inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-glow hover:bg-brand-700"
              >
                Open Planner
              </Link>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {trips.map((trip, idx) => (
                <article
                  key={trip.id}
                  className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card dark:border-slate-700 dark:bg-slate-800"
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

                    <div className="mt-2.5">
                      {idx % 2 === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Planned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                          <Clock className="h-3 w-3" /> Saved Draft
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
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
