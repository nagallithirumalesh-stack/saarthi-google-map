import type { AgentTripResponse, TravelMode, TripType } from "@/types";

/**
 * Single source of truth for realistic Indian travel cost estimates (2025/26 rates).
 * Reused by both recalculatePlanCosts (0ms updates) and TripInsights mode comparison.
 */
export interface ModeEstimateDetail {
  id: TravelMode;
  label: string;
  subtitle: string;
  cost: number;
  perPerson: number;
  hours: number;
  effectiveKm: number;
  hoursMultiplier: number;
  transportLabel: string;
  note?: string;
}

export function estimateAllModes(
  oneWayDistanceKm: number,
  travelers: number,
  tripType: TripType
): ModeEstimateDetail[] {
  const mult = tripType === "round_trip" ? 2 : 1;
  const oneWay = Math.max(10, oneWayDistanceKm);
  const dist = oneWay * mult;
  const ppl = Math.max(1, travelers);
  const suffix = mult === 2 ? " (Round Trip)" : "";

  const cars = Math.max(1, Math.ceil(ppl / 4));
  const bikes = Math.max(1, Math.ceil(ppl / 2));

  // Car: Petrol ~₹102/L ÷ 16 km/L (₹6.38/km) + highway FASTag tolls (~₹1.25/km)
  const carFuel = dist * 6.4;
  const carTolls = dist >= 60 ? dist * 1.25 : 0;
  const carCost = Math.round((carFuel + carTolls) * cars);

  // Bike: Petrol ~₹102/L ÷ 38 km/L (₹2.68/km)
  const bikeCost = Math.round(dist * 2.7 * bikes);

  // Train: Indian Railways realistic avg SL/3AC blend (₹80 base + ₹1.15/km, min ₹160/leg)
  const trainPerLeg = Math.max(160, 80 + oneWay * 1.15);
  const trainCost = Math.round(trainPerLeg * mult * ppl);

  // AC Bus: KSRTC/APSRTC/Volvo AC coach (~₹130 base + ₹1.75/km, min ₹220/leg)
  const busPerLeg = Math.max(220, 130 + oneWay * 1.75);
  const busCost = Math.round(busPerLeg * mult * ppl);

  // Flight: Domestic economy realistic base + taxes (₹2,400/leg + ₹3.6/km)
  const flightPerLeg = 2400 + oneWay * 3.6;
  const flightCost = Math.round(flightPerLeg * mult * ppl);
  const shortHop = oneWay < 280;

  return [
    {
      id: "car",
      label: "Car",
      subtitle: carTolls > 0 ? "Fuel + tolls" : "Fuel only",
      cost: carCost,
      perPerson: Math.round(carCost / ppl),
      hours: Number((dist / 58).toFixed(1)),
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
      transportLabel: `${cars} Car${cars > 1 ? "s" : ""} · ${carTolls > 0 ? "Fuel & Tolls" : "Fuel"}${suffix}`,
    },
    {
      id: "bike",
      label: "Bike",
      subtitle: `${bikes} bike${bikes > 1 ? "s" : ""} · fuel`,
      cost: bikeCost,
      perPerson: Math.round(bikeCost / ppl),
      hours: Number((dist / 50).toFixed(1)),
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
      transportLabel: `${bikes} Bike${bikes > 1 ? "s" : ""} · Fuel${suffix}`,
    },
    {
      id: "train",
      label: "Train",
      subtitle: "Avg SL / 3AC",
      cost: trainCost,
      perPerson: Math.round(trainCost / ppl),
      hours: Number((dist / 62 + 0.6 * mult).toFixed(1)),
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
      transportLabel: `${ppl} Train Ticket${ppl > 1 ? "s" : ""} (SL/3AC)${suffix}`,
    },
    {
      id: "bus",
      label: "Bus",
      subtitle: "AC seater / Volvo",
      cost: busCost,
      perPerson: Math.round(busCost / ppl),
      hours: Number((dist / 48 + 0.4 * mult).toFixed(1)),
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
      transportLabel: `${ppl} AC Bus Seat${ppl > 1 ? "s" : ""}${suffix}`,
    },
    {
      id: "flight",
      label: "Flight",
      subtitle: shortHop ? "Check direct" : "Economy est.",
      cost: flightCost,
      perPerson: Math.round(flightCost / ppl),
      hours: Number((Math.max(0.9, oneWay / 650) * mult + 1.5 * mult).toFixed(1)),
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
      transportLabel: `${ppl} Flight Ticket${ppl > 1 ? "s" : ""}${suffix}`,
      note: shortHop ? "Limited direct flights on short routes" : undefined,
    },
  ];
}

export function estimateTransportCost(
  oneWayDistanceKm: number,
  travelers: number,
  travelMode: TravelMode,
  tripType: TripType
): { cost: number; label: string; effectiveKm: number; hoursMultiplier: number } {
  const all = estimateAllModes(oneWayDistanceKm, travelers, tripType);
  const picked = all.find((m) => m.id === travelMode) ?? all[0];
  return {
    cost: picked.cost,
    label: picked.transportLabel,
    effectiveKm: picked.effectiveKm,
    hoursMultiplier: picked.hoursMultiplier,
  };
}

export function recalculatePlanCosts(
  plan: AgentTripResponse,
  params: {
    travelers: number;
    travelMode: TravelMode;
    tripType: TripType;
    budgetInr: number;
    mood: string;
  }
): AgentTripResponse {
  const prevTripType = plan.itinerary.cost_breakdown.trip_type ?? "one_way";
  const oneWayKm =
    (plan.itinerary as unknown as { one_way_distance_km?: number }).one_way_distance_km ??
    (prevTripType === "round_trip" ? plan.distance_km / 2 : plan.distance_km);

  const baseOneWayHours =
    prevTripType === "round_trip"
      ? plan.drive_duration_hours / 2
      : plan.drive_duration_hours;

  const { cost: transportCost, label: transportLabel, effectiveKm, hoursMultiplier } =
    estimateTransportCost(oneWayKm, params.travelers, params.travelMode, params.tripType);

  const nights = Math.max(0, plan.duration_days - 1);
  const rooms = nights > 0 ? Math.max(1, Math.ceil(params.travelers / 2)) : 0;
  const perNight =
    plan.itinerary.recommended_stay?.cost_per_night_inr ??
    (plan.itinerary.cost_breakdown.rooms && nights > 0
      ? plan.itinerary.cost_breakdown.stay_inr /
        Math.max(1, plan.itinerary.cost_breakdown.rooms * nights)
      : 3200);
  const stayCost = Math.round(perNight * nights * rooms);

  let perPersonActivities = 0;
  for (const day of plan.itinerary.days) {
    for (const stop of day.stops) {
      perPersonActivities += Number(stop.estimated_cost_inr || 0);
    }
  }
  const activitiesTotal = Math.round(perPersonActivities * params.travelers);
  const subtotal = transportCost + stayCost + activitiesTotal;
  const miscBuffer = Math.round(subtotal * 0.08);
  const total = Math.round(subtotal + miscBuffer);
  const perPerson = Math.round(total / Math.max(1, params.travelers));

  let budgetStatus: "under" | "on_target" | "over" | "none" = "none";
  let budgetDelta = 0;
  if (params.budgetInr > 0) {
    budgetDelta = Math.round(params.budgetInr - total);
    if (budgetDelta >= 0) budgetStatus = "under";
    else if (Math.abs(budgetDelta) <= params.budgetInr * 0.12) budgetStatus = "on_target";
    else budgetStatus = "over";
  }

  return {
    ...plan,
    distance_km: effectiveKm,
    drive_duration_hours: Number((baseOneWayHours * hoursMultiplier).toFixed(1)),
    budget_estimate: total,
    itinerary: {
      ...plan.itinerary,
      travelers: params.travelers,
      travel_mode: params.travelMode,
      trip_type: params.tripType,
      mood: params.mood,
      distance_km: effectiveKm,
      drive_duration_hours: Number((baseOneWayHours * hoursMultiplier).toFixed(1)),
      cost_breakdown: {
        ...plan.itinerary.cost_breakdown,
        fuel_inr: transportCost,
        transport_inr: transportCost,
        transport_label: transportLabel,
        stay_inr: stayCost,
        rooms,
        nights,
        activities_and_food_inr: activitiesTotal,
        misc_buffer_inr: miscBuffer,
        travelers: params.travelers,
        travel_mode: params.travelMode,
        trip_type: params.tripType,
        total_inr: total,
        per_person_inr: perPerson,
        budget_target_inr: params.budgetInr > 0 ? params.budgetInr : null,
        budget_status: budgetStatus,
        budget_delta_inr: budgetDelta,
      },
    },
  };
}
