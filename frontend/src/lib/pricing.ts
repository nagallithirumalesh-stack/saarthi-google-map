import type { AgentTripResponse, TravelMode, TripType } from "@/types";

/**
 * Mirrors backend _estimate_transport_cost & _recalculate_budget exactly
 * so changing Trip Type, Mode, People, or Budget updates the loaded plan
 * in real time with 100% accuracy (0ms latency).
 */
export function estimateTransportCost(
  oneWayDistanceKm: number,
  travelers: number,
  travelMode: TravelMode,
  tripType: TripType
): { cost: number; label: string; effectiveKm: number; hoursMultiplier: number } {
  const mult = tripType === "round_trip" ? 2 : 1;
  const dist = Math.max(10, oneWayDistanceKm) * mult;
  const suffix = mult === 2 ? " (Round Trip)" : "";

  if (travelMode === "bike") {
    const vehicles = Math.max(1, Math.ceil(travelers / 2));
    return {
      cost: Math.round(dist * 3.4 * vehicles),
      label: `${vehicles} Bike${vehicles > 1 ? "s" : ""} · Fuel${suffix}`,
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
    };
  }
  if (travelMode === "train") {
    return {
      cost: Math.round(dist * 1.45 * travelers),
      label: `${travelers} Train Ticket${travelers > 1 ? "s" : ""}${suffix}`,
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
    };
  }
  if (travelMode === "bus") {
    return {
      cost: Math.round(dist * 2.15 * travelers),
      label: `${travelers} AC Bus Seat${travelers > 1 ? "s" : ""}${suffix}`,
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
    };
  }
  if (travelMode === "flight") {
    return {
      cost: Math.round((1850 * mult + dist * 4.8) * travelers),
      label: `${travelers} Flight Ticket${travelers > 1 ? "s" : ""}${suffix}`,
      effectiveKm: Number(dist.toFixed(1)),
      hoursMultiplier: mult,
    };
  }

  const vehicles = Math.max(1, Math.ceil(travelers / 4));
  return {
    cost: Math.round((dist * 7.8 + dist * 1.2) * vehicles),
    label: `${vehicles} Car${vehicles > 1 ? "s" : ""} · Fuel & Tolls${suffix}`,
    effectiveKm: Number(dist.toFixed(1)),
    hoursMultiplier: mult,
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
