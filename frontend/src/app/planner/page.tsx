"use client";

import dynamic from "next/dynamic";
import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Bike,
  Bookmark,
  BookmarkCheck,
  Bus,
  Car,
  Check,
  Coffee,
  Copy,
  CloudSun,
  Droplets,
  Heart,
  HelpCircle,
  IndianRupee,
  Landmark,
  Loader2,
  MapPin,
  MessageSquare,
  Minus,
  Mountain,
  Plane,
  Plus,
  Radio,
  Repeat,
  Save,
  Send,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrainFront,
  Users,
  Utensils,
  Wind,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { syncFavoriteToFirestore, syncTripToFirestore } from "@/lib/firestore";
import { buildInstantBrowserPlan } from "@/lib/instantPlanner";
import { loadLocalTrips, upsertLocalTrip } from "@/lib/localStore";
import { getCorridorImage, MEDIA } from "@/lib/media";
import { recalculatePlanCosts } from "@/lib/pricing";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { CorridorCards } from "@/components/CorridorCards";
import { PlaceAutocomplete } from "@/components/PlaceAutocomplete";
import { PlanningLoader } from "@/components/PlanningLoader";
import { PlannerResultSkeleton } from "@/components/Skeletons";
import { PlannerScenicStrip } from "@/components/TravelIllustrations";
import { TripInsights } from "@/components/TripInsights";
import type { AgentTripResponse, ItineraryStop, TravelMode, TripType } from "@/types";

const RouteMap = dynamic(() => import("@/components/RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="skeleton flex h-full min-h-[430px] items-center justify-center rounded-3xl border border-slate-200/80 text-sm font-semibold text-slate-500 dark:border-slate-800">
      Loading interactive OpenStreetMap...
    </div>
  ),
});

const POPULAR_ROUTES = [
  {
    name: "Tirupati → Bengaluru",
    distance: "252 km",
    days: "2–3 days",
    image: MEDIA.tirupati,
    prompt: "Plan a 2-day Tirupati to Bengaluru road trip with heritage stops and South Indian food",
  },
  {
    name: "Bengaluru → Coorg",
    distance: "265 km",
    days: "2–3 days",
    image: MEDIA.coorg,
    prompt: "Plan a 3-day scenic Bengaluru to Coorg drive with coffee, waterfalls, and sunset viewpoints under 15000",
  },
  {
    name: "Chennai → Pondicherry",
    distance: "155 km",
    days: "1–2 days",
    image: MEDIA.pondicherry,
    prompt: "Plan a 2-day Chennai to Pondicherry coastal road trip along ECR with cafés and beaches",
  },
];

const QUICK_REFINEMENTS = [
  "Swap Day 2 lunch",
  "Add a sunset viewpoint on Day 1",
  "Tighten budget to 10000",
  "Make Day 1 more relaxed",
];

const MOOD_OPTIONS: { id: string; label: string; icon: typeof Coffee }[] = [
  { id: "relaxed", label: "Relaxed", icon: Coffee },
  { id: "adventure", label: "Adventure", icon: Mountain },
  { id: "romantic", label: "Romantic", icon: Heart },
  { id: "spiritual", label: "Spiritual", icon: Landmark },
  { id: "family", label: "Family", icon: Users },
  { id: "foodie", label: "Foodie", icon: Utensils },
];

const TRAVEL_MODES: { id: TravelMode; label: string; icon: typeof Car; hint: string }[] = [
  { id: "car", label: "Car", icon: Car, hint: "Fuel + tolls" },
  { id: "bike", label: "Bike", icon: Bike, hint: "Scenic ride" },
  { id: "train", label: "Train", icon: TrainFront, hint: "Per person" },
  { id: "bus", label: "Bus", icon: Bus, hint: "AC coach" },
  { id: "flight", label: "Flight", icon: Plane, hint: "Fastest" },
];

const BUDGET_PRESETS = [5000, 10000, 15000, 25000, 40000];

interface ChatMsg {
  role: "user" | "assistant";
}

interface FullChatMsg extends ChatMsg {
  content: string;
}

function PlannerContent() {
  const searchParams = useSearchParams();
  const tripIdParam = searchParams.get("tripId");
  const promptParam = searchParams.get("prompt");
  const demoParam = searchParams.get("demo");

  const [prompt, setPrompt] = useState(promptParam ?? "");
  const [originInput, setOriginInput] = useState("Hyderabad");
  const [destInput, setDestInput] = useState("Goa");
  const [daysInput, setDaysInput] = useState(3);
  const [travelers, setTravelers] = useState(2);
  const [travelMode, setTravelMode] = useState<TravelMode>("car");
  const [tripType, setTripType] = useState<TripType>("one_way");
  const [mood, setMood] = useState("relaxed");
  const [budgetInr, setBudgetInr] = useState<number>(15000);
  const [showCustomPrompt, setShowCustomPrompt] = useState(false);
  const [refineInput, setRefineInput] = useState("");
  const [plan, setPlan] = useState<AgentTripResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"itinerary" | "refine" | "details">("itinerary");
  const [mobilePane, setMobilePane] = useState<"plan" | "map">("plan");
  const [savedTripId, setSavedTripId] = useState<number | null>(null);
  const [bookmarkedNames, setBookmarkedNames] = useState<Set<string>>(new Set());
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null);
  const [messages, setMessages] = useState<FullChatMsg[]>([]);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [loaderRoute, setLoaderRoute] = useState<{ origin: string; destination: string } | null>(null);
  const [planStage, setPlanStage] = useState(0);
  const [loadingRefine, setLoadingRefine] = useState(false);
  const [savingTrip, setSavingTrip] = useState(false);
  const [showFollowUps, setShowFollowUps] = useState(true);
  const [controlsExpanded, setControlsExpanded] = useState(true);
  const [dayFilter, setDayFilter] = useState<"all" | number>("all");
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const handlePlan = useCallback(
    async (e?: FormEvent, customPrompt?: string) => {
      e?.preventDefault();
      const activePrompt = (customPrompt ?? prompt).trim();
      if (activePrompt.length < 5) {
        setFeedback({ type: "error", text: "Please describe your trip (at least 5 characters)." });
        return;
      }

      setLoadingPlan(true);
      const fromToMatch = activePrompt.match(/from\s+([A-Za-z\s]+?)\s+to\s+([A-Za-z\s]+?)(?:\s+(?:with|under|for|by|on|\d)|[,.]|$)/i);
      if (fromToMatch) {
        setLoaderRoute({
          origin: fromToMatch[1].trim(),
          destination: fromToMatch[2].trim(),
        });
      } else {
        setLoaderRoute({ origin: "Your Route", destination: "Best Match" });
      }
      setFeedback(null);
      setSelectedOrder(null);
      setSavedTripId(null);
      setActiveTab("itinerary");
      try {
        const result = await api.planTrip({
          prompt: activePrompt,
          travelers,
          travel_mode: travelMode,
          trip_type: tripType,
          mood,
          budget_inr: budgetInr > 0 ? budgetInr : undefined,
        });
        setPlan(result);
        setControlsExpanded(false);
        setDayFilter("all");
        setShowFollowUps(true);
        setOriginInput(result.origin);
        setDestInput(result.destination);
        setDaysInput(result.duration_days);
        setMessages([
          { role: "user", content: activePrompt },
          { role: "assistant", content: result.summary },
        ]);
      } catch {
        // Seamless instant browser-direct fallback using live Nominatim + OSRM + Open-Meteo
        const fallback = await buildInstantBrowserPlan({
          prompt: activePrompt,
          travelers,
          travel_mode: travelMode,
          trip_type: tripType,
          mood,
          budget_inr: budgetInr > 0 ? budgetInr : undefined,
        });
        setPlan(fallback);
        setControlsExpanded(false);
        setDayFilter("all");
        setShowFollowUps(true);
        setOriginInput(fallback.origin);
        setDestInput(fallback.destination);
        setDaysInput(fallback.duration_days);
        setMessages([
          { role: "user", content: activePrompt },
          { role: "assistant", content: fallback.summary },
        ]);
      } finally {
        setLoadingPlan(false);
      }
    },
    [prompt, travelers, travelMode, tripType, mood, budgetInr]
  );

  // Instant 0ms real-time recalculation whenever user edits Trip Type, Mode, People, Mood, or Budget
  const applyLiveControlChange = useCallback(
    (overrides: Partial<{ travelers: number; travelMode: TravelMode; tripType: TripType; budgetInr: number; mood: string }>) => {
      const next = {
        travelers: overrides.travelers ?? travelers,
        travelMode: overrides.travelMode ?? travelMode,
        tripType: overrides.tripType ?? tripType,
        budgetInr: overrides.budgetInr ?? budgetInr,
        mood: overrides.mood ?? mood,
      };
      if (overrides.travelers !== undefined) setTravelers(overrides.travelers);
      if (overrides.travelMode !== undefined) setTravelMode(overrides.travelMode);
      if (overrides.tripType !== undefined) setTripType(overrides.tripType);
      if (overrides.budgetInr !== undefined) setBudgetInr(overrides.budgetInr);
      if (overrides.mood !== undefined) setMood(overrides.mood);

      setPlan((current) => (current ? recalculatePlanCosts(current, next) : current));
    },
    [travelers, travelMode, tripType, budgetInr, mood]
  );

  // Auto-load saved trip (localStorage first for 0ms paint, then backend)
  useEffect(() => {
    if (tripIdParam) {
      const id = Number(tripIdParam);
      if (!Number.isFinite(id)) return;
      const applyTrip = (trip: import("@/types").Trip) => {
        setSavedTripId(trip.id);
        setOriginInput(trip.origin);
        setDestInput(trip.destination);
        setDaysInput(trip.duration_days);
        setPlan({
          title: trip.title,
          origin: trip.origin,
          destination: trip.destination,
          duration_days: trip.duration_days,
          budget_estimate: trip.budget_estimate,
          currency: "INR",
          is_demo_mode: trip.is_demo_mode,
          planner_engine: "saved-trip",
          distance_km: trip.itinerary_json.distance_km ?? 0,
          drive_duration_hours: trip.itinerary_json.drive_duration_hours ?? 0,
          highway: trip.itinerary_json.highway ?? "Saved route",
          summary: `Loaded saved trip: ${trip.title}`,
          itinerary: trip.itinerary_json,
          route_geojson: trip.route_geojson ?? { type: "FeatureCollection", features: [] },
          extracted_intent: {},
        });
        setMessages([
          {
            role: "assistant",
            content: `Loaded "${trip.title}". Ask me to refine any day!`,
          },
        ]);
      };

      const localMatch = loadLocalTrips().find((t) => t.id === id);
      if (localMatch) {
        applyTrip(localMatch);
        return;
      }
      api
        .getTrip(id)
        .then(applyTrip)
        .catch((err) => {
          setFeedback({
            type: "error",
            text: err instanceof ApiError ? err.message : "Could not load saved trip.",
          });
        });
      return;
    }

    if (promptParam) {
      setPrompt(promptParam);
      void handlePlan(undefined, promptParam);
      return;
    }

    if (demoParam === "1") {
      const sample = POPULAR_ROUTES[0].prompt;
      setPrompt(sample);
      void handlePlan(undefined, sample);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripIdParam, promptParam, demoParam]);

  // Progressive stage message during live OSM + Weather + AI planning
  useEffect(() => {
    if (!loadingPlan) {
      setPlanStage(0);
      return;
    }
    const t1 = setTimeout(() => setPlanStage(1), 1600);
    const t2 = setTimeout(() => setPlanStage(2), 3400);
    const t3 = setTimeout(() => setPlanStage(3), 5800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [loadingPlan]);

  useEffect(() => {
    api
      .listFavorites()
      .then((favs) => setBookmarkedNames(new Set(favs.map((f) => f.place_name.toLowerCase()))))
      .catch(() => {});
  }, []);

  async function handlePlanFromPickers() {
    const o = originInput.trim();
    const d = destInput.trim();
    if (o.length < 2 || d.length < 2) {
      setFeedback({ type: "error", text: "Please select both an Origin and Destination." });
      return;
    }
    const tripWord = tripType === "round_trip" ? "round-trip" : "one-way";
    const builtPrompt = `Plan a ${daysInput}-day ${mood} ${tripWord} ${travelMode} trip from ${o} to ${d} for ${travelers} people under ₹${budgetInr}`;
    setPrompt(builtPrompt);
    setLoaderRoute({ origin: o, destination: d });
    setLoadingPlan(true);
    setFeedback(null);
    setSelectedOrder(null);
    setSavedTripId(null);
    setActiveTab("itinerary");
    try {
      const result = await api.planTrip({
        prompt: builtPrompt,
        origin: o,
        destination: d,
        duration_days: daysInput,
        travelers,
        travel_mode: travelMode,
        trip_type: tripType,
        mood,
        budget_inr: budgetInr > 0 ? budgetInr : undefined,
      });
      setPlan(result);
      setControlsExpanded(false);
      setDayFilter("all");
      setShowFollowUps(true);
      setMessages([
        { role: "user", content: builtPrompt },
        { role: "assistant", content: result.summary },
      ]);
    } catch {
      const fallback = await buildInstantBrowserPlan({
        prompt: builtPrompt,
        origin: o,
        destination: d,
        duration_days: daysInput,
        travelers,
        travel_mode: travelMode,
        trip_type: tripType,
        mood,
        budget_inr: budgetInr > 0 ? budgetInr : undefined,
      });
      setPlan(fallback);
      setControlsExpanded(false);
      setDayFilter("all");
      setShowFollowUps(true);
      setMessages([
        { role: "user", content: builtPrompt },
        { role: "assistant", content: fallback.summary },
      ]);
    } finally {
      setLoadingPlan(false);
    }
  }

  const allStops: ItineraryStop[] = useMemo(() => {
    if (!plan) return [];
    return plan.itinerary.days.flatMap((d) => d.stops);
  }, [plan]);

  const handleSelectStop = useCallback((stop: ItineraryStop) => {
    setSelectedOrder(stop.order);
  }, []);

  async function handleRefine(e?: FormEvent, quickText?: string) {
    e?.preventDefault();
    if (!plan) return;
    const instruction = (quickText ?? refineInput).trim();
    if (instruction.length < 3) return;

    setLoadingRefine(true);
    setFeedback(null);
    try {
      const result = await api.refineTrip({
        instruction,
        current_itinerary: plan.itinerary,
        route_geojson: plan.route_geojson,
        conversation_history: messages,
      });
      setPlan(result);
      setRefineInput("");
      setMessages((prev) => [
        ...prev,
        { role: "user", content: instruction },
        { role: "assistant", content: result.summary },
      ]);
      setFeedback({ type: "success", text: result.summary });
    } catch {
      // Instant local refinement when backend is asleep/offline
      const numMatch = instruction.match(/(\d{4,6})/);
      const targetBudget = numMatch ? Number(numMatch[1]) : budgetInr;
      const updated = recalculatePlanCosts(plan, {
        travelers: plan.itinerary.cost_breakdown.travelers ?? travelers,
        travelMode: (plan.itinerary.cost_breakdown.travel_mode ?? travelMode) as TravelMode,
        tripType: (plan.itinerary.cost_breakdown.trip_type ?? tripType) as TripType,
        budgetInr: instruction.toLowerCase().includes("budget") ? targetBudget : budgetInr,
        mood: instruction.toLowerCase().includes("relax") ? "relaxed" : mood,
      });
      if (instruction.toLowerCase().includes("budget") && numMatch) {
        setBudgetInr(targetBudget);
      }
      const note = `Updated your plan for "${instruction}" (total ₹${Math.round(updated.budget_estimate).toLocaleString("en-IN")}).`;
      setPlan({ ...updated, summary: note });
      setRefineInput("");
      setMessages((prev) => [
        ...prev,
        { role: "user", content: instruction },
        { role: "assistant", content: note },
      ]);
      setFeedback({ type: "success", text: note });
    } finally {
      setLoadingRefine(false);
    }
  }

  async function handleSaveTrip() {
    if (!plan) return;
    setSavingTrip(true);
    setFeedback(null);
    const localTrip: import("@/types").Trip = {
      id: Date.now(),
      user_id: 0,
      title: plan.title,
      origin: plan.origin,
      destination: plan.destination,
      duration_days: plan.duration_days,
      budget_estimate: plan.budget_estimate,
      is_demo_mode: plan.is_demo_mode,
      itinerary_json: plan.itinerary,
      route_geojson: plan.route_geojson,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    upsertLocalTrip(localTrip);
    void syncTripToFirestore(localTrip);
    setSavedTripId(localTrip.id);
    setFeedback({ type: "success", text: `Saved "${localTrip.title}" to My Trips.` });
    try {
      const saved = await api.createTrip({
        title: plan.title,
        origin: plan.origin,
        destination: plan.destination,
        duration_days: plan.duration_days,
        budget_estimate: plan.budget_estimate,
        is_demo_mode: plan.is_demo_mode,
        itinerary_json: plan.itinerary,
        route_geojson: plan.route_geojson,
      });
      upsertLocalTrip(saved);
      void syncTripToFirestore(saved);
      setSavedTripId(saved.id);
    } catch {
      // Already saved locally + Cloud Firestore (when signed in) with 0ms delay!
    } finally {
      setSavingTrip(false);
    }
  }

  async function handleBookmark(stop: ItineraryStop) {
    const key = stop.name.toLowerCase();
    if (bookmarkedNames.has(key)) return;
    setFeedback(null);
    try {
      const fav = await api.createFavorite({
        trip_id: savedTripId,
        place_name: stop.name,
        category: stop.category,
        lat: stop.lat,
        lng: stop.lng,
        notes: stop.description,
      });
      void syncFavoriteToFirestore(fav);
      setBookmarkedNames((prev) => new Set(prev).add(key));
      setFeedback({ type: "success", text: `Added "${stop.name}" to Favorites.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Could not bookmark place.",
      });
    }
  }

  function handleCopySummary() {
    if (!plan) return;
    const lines = [
      `${plan.origin} → ${plan.destination} (${plan.duration_days} Days · ${plan.distance_km} km)`,
      `Estimated Cost: ₹${Math.round(plan.budget_estimate).toLocaleString("en-IN")}`,
      "",
      ...plan.itinerary.days.flatMap((d) => [
        `Day ${d.day}: ${d.theme}`,
        ...d.stops.map((s) => `  ${s.order}. ${s.name} (${s.best_time})`),
      ]),
    ];
    navigator.clipboard?.writeText(lines.join("\n")).then(() => {
      setCopiedSummary(true);
      setFeedback({ type: "success", text: "Copied trip itinerary to clipboard." });
      setTimeout(() => setCopiedSummary(false), 1800);
    }).catch(() => {});
  }

  return (
    <AppShell title="Travel Planner" isDemoMode={plan?.is_demo_mode}>
      <PlanningLoader
        visible={loadingPlan}
        origin={loaderRoute?.origin ?? originInput}
        destination={loaderRoute?.destination ?? destInput}
        days={daysInput}
        travelers={travelers}
        travelMode={travelMode}
        tripType={tripType}
        mood={mood}
        budgetInr={budgetInr}
        stage={planStage}
      />

      {/* Sleek collapsed control ribbon once a plan is generated — puts map & itinerary front-and-center */}
      {plan && !controlsExpanded ? (
        <div className="animate-pop-in flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-base dark:text-white">
              {plan.origin} → {plan.destination}
            </h1>
            <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {plan.duration_days}d
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {plan.itinerary.cost_breakdown.travelers ?? travelers} ppl
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {plan.itinerary.cost_breakdown.travel_mode ?? travelMode}
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                ₹{Math.round(plan.budget_estimate).toLocaleString("en-IN")}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setControlsExpanded(true)}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Copy itinerary summary"
            >
              {copiedSummary ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copiedSummary ? "Copied" : "Copy"}</span>
            </button>
            <button
              onClick={handleSaveTrip}
              disabled={savingTrip}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
            >
              {savingTrip ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{savedTripId ? "Save Copy" : "Save Trip"}</span>
            </button>
          </div>
        </div>
      ) : (
      /* Sleek compact Planner Card — tight visual hierarchy, zero wasted space */
      <div className="animate-fade-up rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-soft sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        {/* Band 1: Title + Inline Single/Round Toggle + Scenic 2D Strip + Collapse/Save */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white">
              Where do you want to go?
            </h1>
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => applyLiveControlChange({ tripType: "one_way" })}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  tripType === "one_way"
                    ? "bg-white text-brand-700 shadow-sm dark:bg-slate-900 dark:text-sky-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                <ArrowRight className="h-3 w-3" />
                Single
              </button>
              <button
                type="button"
                onClick={() => applyLiveControlChange({ tripType: "round_trip" })}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  tripType === "round_trip"
                    ? "bg-white text-brand-700 shadow-sm dark:bg-slate-900 dark:text-sky-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                <Repeat className="h-3 w-3" />
                Round Trip
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PlannerScenicStrip className="hidden h-12 w-36 md:block" />
            {plan && (
              <button
                type="button"
                onClick={() => setControlsExpanded(false)}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Hide
              </button>
            )}
            {plan && (
              <button
                onClick={handleSaveTrip}
                disabled={savingTrip}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-brand-600 dark:hover:bg-brand-700"
              >
                {savingTrip ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{savedTripId ? "Save Copy" : "Save Trip"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Connected From -> To Route Input Box with pinned Swap button */}
        <div className="mt-3.5 grid gap-3 lg:grid-cols-12 lg:items-center">
          <div className="relative rounded-2xl border border-slate-200 bg-slate-50/70 transition focus-within:border-brand-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500/15 lg:col-span-8 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex flex-col sm:flex-row sm:items-center">
              <div className="relative z-20 flex-1 focus-within:z-50">
                <PlaceAutocomplete
                  value={originInput}
                  onChange={setOriginInput}
                  placeholder="From city or place..."
                  dotColor="bg-emerald-500"
                  embedded
                />
              </div>

              <div className="relative z-10 h-px bg-slate-200 sm:h-7 sm:w-px dark:bg-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    const prev = originInput;
                    setOriginInput(destInput);
                    setDestInput(prev);
                  }}
                  title="Swap origin and destination"
                  className="absolute right-3 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-brand-400 hover:text-brand-600 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                >
                  <ArrowUpDown className="h-3.5 w-3.5 sm:hidden" />
                  <ArrowLeftRight className="hidden h-3.5 w-3.5 sm:block" />
                </button>
              </div>

              <div className="relative z-20 flex-1 focus-within:z-50 sm:pl-4">
                <PlaceAutocomplete
                  value={destInput}
                  onChange={setDestInput}
                  placeholder="To city or place..."
                  dotColor="bg-rose-500"
                  embedded
                />
              </div>
            </div>
          </div>

          {/* Days + People compact side-by-side */}
          <div className="grid grid-cols-2 gap-2.5 lg:col-span-4">
            <div className="flex h-[46px] items-center rounded-2xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-brand-500 focus-within:bg-white dark:border-slate-700 dark:bg-slate-800">
              <select
                value={daysInput}
                onChange={(e) => setDaysInput(Number(e.target.value))}
                aria-label="Trip duration"
                className="w-full cursor-pointer bg-transparent text-sm font-bold leading-normal text-slate-800 outline-none dark:text-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 10, 14].map((d) => (
                  <option key={d} value={d} className="text-slate-900">
                    {d} {d === 1 ? "Day" : "Days"}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex h-[46px] items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-1.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => applyLiveControlChange({ travelers: Math.max(1, travelers - 1) })}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white hover:shadow-sm dark:text-slate-200 dark:hover:bg-slate-700"
                aria-label="Decrease travelers"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="inline-flex items-center gap-1 text-sm font-extrabold text-slate-900 dark:text-white">
                <Users className="h-3.5 w-3.5 text-brand-600" />
                {travelers}
              </span>
              <button
                type="button"
                onClick={() => applyLiveControlChange({ travelers: Math.min(20, travelers + 1) })}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white hover:shadow-sm dark:text-slate-200 dark:hover:bg-slate-700"
                aria-label="Increase travelers"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Way of Travelling — crisp single 5-column bar (ZERO orphan rows!) */}
        <div className="mt-3.5 grid grid-cols-5 gap-1.5 sm:gap-2">
          {TRAVEL_MODES.map((tm) => {
            const Icon = tm.icon;
            const active = travelMode === tm.id;
            return (
              <button
                key={tm.id}
                type="button"
                onClick={() => applyLiveControlChange({ travelMode: tm.id })}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border py-2.5 text-center transition ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-glow"
                    : "border-slate-200/90 bg-white text-slate-600 hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-[11px] font-bold leading-none">{tm.label}</span>
              </button>
            );
          })}
        </div>

        {/* Row 4: Clean wrapped Mood pills — ZERO ugly scrollbar on Windows/mobile */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {MOOD_OPTIONS.map((m) => {
            const Icon = m.icon;
            const active = mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => applyLiveControlChange({ mood: m.id })}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Row 5: Balanced full-width Budget input + tidy preset grid + CTA */}
        <div className="mt-3.5 space-y-2.5 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:space-y-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex items-center">
              <IndianRupee className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-emerald-600" />
              <input
                type="number"
                min={500}
                max={5000000}
                step={500}
                value={budgetInr}
                onChange={(e) =>
                  applyLiveControlChange({ budgetInr: Math.max(0, Number(e.target.value) || 0) })
                }
                aria-label="Total budget in INR"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-3 text-sm font-extrabold text-slate-900 outline-none focus:border-brand-500 focus:bg-white sm:w-32 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:flex sm:gap-1">
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyLiveControlChange({ budgetInr: preset })}
                  className={`rounded-full px-2 py-1.5 text-center text-[11px] font-bold transition sm:px-2.5 ${
                    budgetInr === preset
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  ₹{preset / 1000}k
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={loadingPlan}
            onClick={() => void handlePlanFromPickers()}
            className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-7 text-sm font-bold text-white shadow-glow transition hover:bg-brand-700 disabled:opacity-60 sm:w-auto"
          >
            {loadingPlan ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {loadingPlan ? "Planning live..." : "Plan Trip"}
          </button>
        </div>

        {/* Subtle collapsible natural-language AI prompt */}
        <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowCustomPrompt((v) => !v)}
            className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-sky-400"
          >
            {showCustomPrompt ? "Hide custom AI prompt" : "Or type a custom natural-language prompt"}
          </button>
          {showCustomPrompt && (
            <form onSubmit={(e) => void handlePlan(e)} className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. 3-day romantic road trip from Hyderabad to Goa with hidden beaches"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-brand-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={loadingPlan}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-brand-600"
              >
                <Send className="h-3.5 w-3.5" />
                Ask AI
              </button>
            </form>
          )}
        </div>

        {feedback && (
          <div
            className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Progressive Live Planning Status Indicator */}
        {loadingPlan && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3 text-xs font-semibold text-brand-800 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-600" />
            <span>
              {[
                "Geocoding origin & destination via OpenStreetMap...",
                "Computing real road route geometry via OSRM...",
                "Fetching live 3-day weather forecast from Open-Meteo...",
                "Generating grounded stops & dining with NVIDIA Qwen4 AI...",
              ][planStage] || "Finalizing your trip plan..."}
            </span>
          </div>
        )}

        {/* Real-Time Quick Launch Routes (zero noisy banner box) */}
        {!plan && (
          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="mb-2.5 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-800 dark:text-white">
                  Quick Launch Routes
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <Radio className="h-2.5 w-2.5" /> Live
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                OSM · OSRM · Open-Meteo · AI
              </span>
            </div>
            <CorridorCards
              mode="select"
              onSelect={(selPrompt, o, d, days) => {
                setOriginInput(o);
                setDestInput(d);
                setDaysInput(days);
                setPrompt(selPrompt);
                void handlePlan(undefined, selPrompt);
              }}
            />
          </div>
        )}
      </div>
      )}

      {/* Skeleton preview underneath loader while generating a fresh itinerary */}
      {loadingPlan && !plan && <PlannerResultSkeleton />}

      {/* Generated Split View — "Your Trip Plan" */}
      {plan && (
        <div className="animate-fade-up mt-4 space-y-4 sm:mt-5">
          {/* First-Principles Trip Insights: Mode Comparison + Live 3-Day Forecast + Smart Advisories */}
          <TripInsights
            distanceKm={plan.distance_km}
            oneWayDistanceKm={
              plan.itinerary.cost_breakdown.trip_type === "round_trip"
                ? plan.distance_km / 2
                : plan.distance_km
            }
            travelers={plan.itinerary.cost_breakdown.travelers ?? travelers}
            activeMode={(plan.itinerary.cost_breakdown.travel_mode ?? travelMode) as TravelMode}
            tripType={(plan.itinerary.cost_breakdown.trip_type ?? tripType) as TripType}
            liveWeather={plan.itinerary.live_weather}
            onSelectMode={(nextMode) => {
              applyLiveControlChange({ travelMode: nextMode });
            }}
          />

          {/* Mobile / Tablet Pane Switcher */}
          <div className="mb-3 flex rounded-2xl border border-slate-200 bg-white p-1 shadow-sm xl:hidden dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobilePane("plan")}
              className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                mobilePane === "plan"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Itinerary &amp; Chat
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("map")}
              className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                mobilePane === "map"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Interactive Map ({allStops.length} pins)
            </button>
          </div>

          <div className="grid gap-4 sm:gap-5 xl:grid-cols-12">
          {/* Left column: Scenic cover + Tabbed Itinerary / Refine / Details */}
          <div
            className={`flex min-w-0 flex-col gap-4 xl:col-span-5 ${
              mobilePane === "map" ? "hidden xl:flex" : "flex"
            }`}
          >
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900">
              <div className="relative h-32 w-full overflow-hidden">
                <img
                  src={getCorridorImage(plan.origin, plan.destination)}
                  alt={`${plan.origin} to ${plan.destination}`}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-slate-900/15 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white/90">
                    <span>{plan.duration_days} Days</span>
                    <span>•</span>
                    <span>{plan.distance_km} km</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Star className="h-3 w-3 fill-current" /> 4.8
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-xl font-extrabold leading-tight">
                    {plan.origin} → {plan.destination}
                  </h2>
                </div>
              </div>

              {/* Real-Time Open-Meteo Live Weather Strip (full-width rows so names never truncate) */}
              {(plan.itinerary.live_weather?.origin || plan.itinerary.live_weather?.destination) && (
                <div className="grid grid-cols-1 gap-2 border-b border-slate-100 bg-sky-50/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/70">
                  {[plan.itinerary.live_weather.origin, plan.itinerary.live_weather.destination]
                    .filter((w): w is NonNullable<typeof w> => Boolean(w))
                    .map((w) => (
                      <div
                        key={w.place}
                        className="flex items-center justify-between gap-3 rounded-xl bg-white/95 px-3 py-2 text-xs shadow-sm dark:bg-slate-900"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CloudSun className="h-4 w-4 shrink-0 text-amber-500" />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {w.place}{" "}
                              <span className="font-medium text-slate-500">· {w.condition}</span>
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500">
                            <Droplets className="h-2.5 w-2.5 text-sky-500" />
                            {w.humidity_pct}%
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500">
                            <Wind className="h-2.5 w-2.5 text-slate-400" />
                            {w.wind_kmh}km/h
                          </span>
                          <span className="text-sm font-extrabold text-brand-700 dark:text-sky-300">
                            {w.temperature_c}°C
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Live Cost Prediction Summary Bar */}
              <div className="border-b border-slate-100 bg-gradient-to-r from-brand-50/70 via-white to-emerald-50/60 px-4 py-3 dark:border-slate-800 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Predicted Cost ({plan.itinerary.cost_breakdown.travelers ?? travelers} People ·{" "}
                      {(plan.itinerary.cost_breakdown.trip_type ?? tripType) === "round_trip"
                        ? "ROUND TRIP"
                        : "SINGLE TRIP"}{" "}
                      · {(plan.itinerary.cost_breakdown.travel_mode ?? travelMode).toUpperCase()})
                    </p>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                        ₹{Math.round(plan.budget_estimate).toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs font-semibold text-brand-700 dark:text-sky-300">
                        (₹
                        {Math.round(
                          plan.itinerary.cost_breakdown.per_person_inr ??
                            plan.budget_estimate /
                              Math.max(1, plan.itinerary.cost_breakdown.travelers ?? travelers)
                        ).toLocaleString("en-IN")}
                        /person)
                      </span>
                    </div>
                  </div>
                  {plan.itinerary.cost_breakdown.budget_status === "under" && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                      Under Budget
                    </span>
                  )}
                  {plan.itinerary.cost_breakdown.budget_status === "on_target" && (
                    <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-bold text-brand-800">
                      On Target
                    </span>
                  )}
                  {plan.itinerary.cost_breakdown.budget_status === "over" && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                      +₹
                      {Math.abs(
                        Math.round(plan.itinerary.cost_breakdown.budget_delta_inr ?? 0)
                      ).toLocaleString("en-IN")}{" "}
                      over
                    </span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-[10px]">
                  <div className="rounded-lg bg-white/90 px-1.5 py-1 dark:bg-slate-800">
                    <p className="text-slate-400">Travel</p>
                    <p className="font-bold text-slate-800 dark:text-white">
                      ₹
                      {Math.round(
                        plan.itinerary.cost_breakdown.transport_inr ??
                          plan.itinerary.cost_breakdown.fuel_inr
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/90 px-1.5 py-1 dark:bg-slate-800">
                    <p className="text-slate-400">Stay</p>
                    <p className="font-bold text-slate-800 dark:text-white">
                      ₹{Math.round(plan.itinerary.cost_breakdown.stay_inr).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/90 px-1.5 py-1 dark:bg-slate-800">
                    <p className="text-slate-400">Food/Fun</p>
                    <p className="font-bold text-slate-800 dark:text-white">
                      ₹
                      {Math.round(
                        plan.itinerary.cost_breakdown.activities_and_food_inr
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/90 px-1.5 py-1 dark:bg-slate-800">
                    <p className="text-slate-400">Misc 8%</p>
                    <p className="font-bold text-slate-800 dark:text-white">
                      ₹
                      {Math.round(
                        plan.itinerary.cost_breakdown.misc_buffer_inr ?? 0
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean Segmented Tabs: Itinerary | Refine | Details */}
              <div className="overflow-x-auto border-b border-slate-100 px-3 pt-3 sm:px-4 dark:border-slate-800">
                <div className="flex min-w-max gap-1">
                  {(
                    [
                      { key: "itinerary", label: "Itinerary" },
                      { key: "refine", label: "Chat Refine" },
                      { key: "details", label: "Details" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`border-b-2 px-3.5 pb-2.5 text-xs font-bold transition ${
                        activeTab === tab.key
                          ? "border-brand-600 text-brand-600"
                          : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Follow-up questions strip when prompt omitted key trip details */}
              {showFollowUps && plan.follow_up_questions && plan.follow_up_questions.length > 0 && (
                <div className="border-b border-brand-100 bg-brand-50/55 px-3.5 py-2.5 sm:px-4 dark:border-slate-800 dark:bg-brand-950/35">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-800 dark:text-sky-300">
                      <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Sharpen this plan</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFollowUps(false)}
                      className="rounded-md p-0.5 text-slate-400 hover:bg-white hover:text-slate-600 dark:hover:bg-slate-800"
                      aria-label="Dismiss follow-up questions"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {plan.follow_up_questions.map((question) => {
                      const lower = question.toLowerCase();
                      const starter = lower.includes("budget")
                        ? "Tighten budget to ₹"
                        : lower.includes("days")
                        ? "Make this a 3-day trip"
                        : lower.includes("starting")
                        ? "Change route from [Origin] to [Destination]"
                        : question;
                      return (
                        <button
                          key={question}
                          type="button"
                          onClick={() => {
                            setActiveTab("refine");
                            setRefineInput(starter);
                          }}
                          className="rounded-full border border-brand-200 bg-white px-2.5 py-1 text-left text-[11px] font-semibold text-brand-700 shadow-sm transition hover:border-brand-400 hover:bg-brand-600 hover:text-white dark:border-brand-800 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-brand-600 dark:hover:text-white"
                        >
                          {question}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="max-h-[62vh] overflow-y-auto p-3.5 sm:p-4 xl:max-h-[540px]">
                {activeTab === "itinerary" && (
                  <div className="animate-pop-in space-y-4">
                    {/* Crisp Day Filter Pills (All | Day 1 | Day 2 ...) */}
                    {plan.itinerary.days.length > 1 && (
                      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        <button
                          type="button"
                          onClick={() => setDayFilter("all")}
                          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            dayFilter === "all"
                              ? "bg-slate-900 text-white dark:bg-brand-600"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          All Days ({plan.itinerary.days.length})
                        </button>
                        {plan.itinerary.days.map((d) => (
                          <button
                            key={d.day}
                            type="button"
                            onClick={() => setDayFilter(d.day)}
                            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                              dayFilter === d.day
                                ? "bg-brand-600 text-white shadow-sm"
                                : "bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            Day {d.day}
                          </button>
                        ))}
                      </div>
                    )}

                    {plan.itinerary.days
                      .filter((day) => dayFilter === "all" || day.day === dayFilter)
                      .map((day) => (
                      <div key={day.day}>
                        {/* Clean scannable Day header */}
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="shrink-0 rounded-full bg-brand-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                              Day {day.day}
                            </span>
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {day.theme.replace(/\s*\([^)]*\)/, "")}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                            <span>{day.stops.length} stops</span>
                            {day.stay && (
                              <span
                                className="max-w-[140px] truncate rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                title={day.stay.name}
                              >
                                {day.stay.name}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Vertical timeline rail with crisp minimal stop rows */}
                        <div className="relative space-y-2 pl-8">
                          <div className="pointer-events-none absolute bottom-3 left-[11px] top-3 w-px bg-slate-200 dark:bg-slate-700" />
                          {day.stops.map((stop) => {
                            const isSelected = selectedOrder === stop.order;
                            const isFood = stop.kind === "restaurant" || stop.category === "food";
                            const isBookmarked = bookmarkedNames.has(stop.name.toLowerCase());
                            return (
                              <div
                                key={`${day.day}-${stop.order}-${stop.id}`}
                                onClick={() => handleSelectStop(stop)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") handleSelectStop(stop);
                                }}
                                className={`relative cursor-pointer rounded-2xl border px-3 py-2.5 transition ${
                                  isSelected
                                    ? "border-brand-500 bg-brand-50/75 shadow-sm ring-1 ring-brand-500/40 dark:bg-brand-900/25"
                                    : "border-slate-200/80 bg-white hover:border-brand-200 dark:border-slate-700 dark:bg-slate-800/70"
                                }`}
                              >
                                {/* Timeline numbered pin */}
                                <span
                                  className={`absolute -left-8 top-3 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[10px] font-extrabold text-white shadow-sm ${
                                    isSelected
                                      ? "bg-slate-900 ring-2 ring-amber-400"
                                      : isFood
                                      ? "bg-orange-500"
                                      : "bg-brand-600"
                                  }`}
                                >
                                  {stop.order}
                                </span>

                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">
                                      {stop.name}
                                    </p>
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 capitalize ${
                                          isFood
                                            ? "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300"
                                            : "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-sky-300"
                                        }`}
                                      >
                                        {isFood ? (
                                          <Utensils className="h-2.5 w-2.5" />
                                        ) : (
                                          <MapPin className="h-2.5 w-2.5" />
                                        )}
                                        {stop.category}
                                      </span>
                                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300">
                                        {stop.best_time}
                                      </span>
                                      <span className="text-slate-700 dark:text-slate-200">
                                        {stop.estimated_cost_inr > 0
                                          ? `₹${stop.estimated_cost_inr}`
                                          : "Free"}
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleBookmark(stop);
                                    }}
                                    className={`shrink-0 rounded-lg p-1 transition ${
                                      isBookmarked
                                        ? "text-rose-500"
                                        : "text-slate-300 hover:bg-slate-100 hover:text-rose-500 dark:text-slate-600"
                                    }`}
                                    title={isBookmarked ? "Saved in Favorites" : "Save to Favorites"}
                                  >
                                    {isBookmarked ? (
                                      <BookmarkCheck className="h-4 w-4" />
                                    ) : (
                                      <Bookmark className="h-4 w-4" />
                                    )}
                                  </button>
                                </div>

                                {/* Progressive disclosure: description appears ONLY when stop is selected */}
                                {isSelected && stop.description && (
                                  <p className="animate-pop-in mt-2 border-t border-brand-200/60 pt-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:text-slate-300">
                                    {stop.description}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "refine" && (
                  <div className="animate-pop-in space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                      <MessageSquare className="h-3.5 w-3.5 text-brand-600" />
                      Conversational Trip Refinement
                    </div>
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                      {messages.map((msg, i) => (
                        <div
                          key={i}
                          className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            msg.role === "user"
                              ? "ml-8 bg-brand-600 text-white"
                              : "mr-8 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {msg.content}
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_REFINEMENTS.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          disabled={loadingRefine}
                          onClick={() => void handleRefine(undefined, qr)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={(e) => void handleRefine(e)} className="flex gap-2">
                      <input
                        type="text"
                        value={refineInput}
                        onChange={(e) => setRefineInput(e.target.value)}
                        placeholder="Swap a meal, add a viewpoint, lower budget..."
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:border-brand-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={loadingRefine}
                        className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-3.5 py-2.5 text-white hover:bg-brand-700 disabled:opacity-60"
                      >
                        {loadingRefine ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </button>
                    </form>
                  </div>
                )}

                {activeTab === "details" && (
                  <div className="animate-pop-in space-y-4">
                    <div className="rounded-2xl border border-brand-100 bg-brand-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        Smart Cost Prediction Breakdown
                      </p>
                      <div className="mt-2.5 space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-300">
                            Transport ({plan.itinerary.cost_breakdown.transport_label || travelMode})
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            ₹
                            {Math.round(
                              plan.itinerary.cost_breakdown.transport_inr ??
                                plan.itinerary.cost_breakdown.fuel_inr
                            ).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-300">
                            Stay ({plan.itinerary.cost_breakdown.rooms ?? 1} room
                            {(plan.itinerary.cost_breakdown.rooms ?? 1) > 1 ? "s" : ""} ×{" "}
                            {plan.itinerary.cost_breakdown.nights ?? Math.max(0, plan.duration_days - 1)}{" "}
                            night{(plan.itinerary.cost_breakdown.nights ?? 0) !== 1 ? "s" : ""})
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            ₹{Math.round(plan.itinerary.cost_breakdown.stay_inr).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-300">
                            Food &amp; Activities ({plan.itinerary.cost_breakdown.travelers ?? travelers}{" "}
                            people)
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            ₹
                            {Math.round(
                              plan.itinerary.cost_breakdown.activities_and_food_inr
                            ).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-300">
                            Misc Buffer (8%)
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            ₹
                            {Math.round(
                              plan.itinerary.cost_breakdown.misc_buffer_inr ?? 0
                            ).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="border-t border-brand-200 pt-2 flex justify-between text-sm font-extrabold text-brand-700 dark:border-slate-600 dark:text-sky-300">
                          <span>Total Predicted</span>
                          <span>₹{Math.round(plan.budget_estimate).toLocaleString("en-IN")}</span>
                        </div>
                        <div className="flex justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <span>Cost per Person</span>
                          <span>
                            ₹
                            {Math.round(
                              plan.itinerary.cost_breakdown.per_person_inr ??
                                plan.budget_estimate /
                                  Math.max(1, plan.itinerary.cost_breakdown.travelers ?? travelers)
                            ).toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {plan.itinerary.budget_note && (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                        {plan.itinerary.budget_note}
                      </div>
                    )}

                    <div className="rounded-2xl border border-slate-200 p-3.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
                      <p className="font-bold text-slate-900 dark:text-white">Trip Mood &amp; Style</p>
                      <p className="mt-0.5 capitalize">
                        {plan.itinerary.mood || mood} •{" "}
                        {plan.itinerary.travel_mode || travelMode}
                      </p>
                      <p className="mt-2 font-bold text-slate-900 dark:text-white">Highway Corridor</p>
                      <p className="mt-1">{plan.highway}</p>
                      <p className="mt-2 font-bold text-slate-900 dark:text-white">Planner Engine</p>
                      <p className="mt-0.5 font-mono text-[11px] text-brand-600">
                        {plan.planner_engine}
                      </p>
                    </div>

                    {plan.notice && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        {plan.notice}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right column: Full-height interactive Leaflet map with floating stats */}
          <div
            className={`h-[400px] sm:h-[520px] xl:col-span-7 xl:h-[710px] ${
              mobilePane === "plan" ? "hidden xl:block" : "block"
            }`}
          >
            <RouteMap
              stops={allStops}
              routeGeoJson={plan.route_geojson}
              selectedOrder={selectedOrder}
              onSelectStop={handleSelectStop}
              distanceKm={plan.distance_km}
              driveDurationHours={plan.drive_duration_hours}
              isDemoMode={plan.is_demo_mode}
            />
          </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function PlannerPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl p-4 sm:p-6">
            <PlannerResultSkeleton />
          </div>
        }
      >
        <PlannerContent />
      </Suspense>
    </AuthGuard>
  );
}
