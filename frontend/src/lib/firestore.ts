import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase";
import type {
  FavoritePlace,
  RouteGeoJSON,
  TravelPreference,
  Trip,
} from "@/types";

/**
 * Serverless Cloud Firestore persistence for users signed in via Firebase Auth.
 * Serializes route_geojson as JSON string because Firestore disallows nested arrays.
 * Gracefully degrades to localStorage if Firestore isn't enabled yet in Firebase Console.
 */
function safeParseGeoJson(raw: unknown): RouteGeoJSON | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw) as RouteGeoJSON;
  } catch {
    return null;
  }
}

export async function syncTripToFirestore(trip: Trip): Promise<boolean> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return false;

  try {
    await setDoc(
      doc(db, "users", uid, "trips", String(trip.id)),
      {
        id: trip.id,
        title: trip.title,
        origin: trip.origin,
        destination: trip.destination,
        duration_days: trip.duration_days,
        budget_estimate: trip.budget_estimate,
        is_demo_mode: trip.is_demo_mode,
        itinerary_json: trip.itinerary_json,
        route_geojson_json: trip.route_geojson
          ? JSON.stringify(trip.route_geojson)
          : null,
        created_at: trip.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
        synced_at: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function fetchTripsFromFirestore(): Promise<Trip[] | null> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return null;

  try {
    const snap = await getDocs(collection(db, "users", uid, "trips"));
    const trips: Trip[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: Number(data.id ?? d.id) || Date.now(),
        user_id: 0,
        title: String(data.title || `${data.origin || "Origin"} → ${data.destination || "Destination"}`),
        origin: String(data.origin || ""),
        destination: String(data.destination || ""),
        duration_days: Number(data.duration_days || 1),
        budget_estimate: Number(data.budget_estimate || 0),
        is_demo_mode: Boolean(data.is_demo_mode),
        itinerary_json: data.itinerary_json,
        route_geojson: safeParseGeoJson(data.route_geojson_json),
        created_at: String(data.created_at || new Date().toISOString()),
        updated_at: String(data.updated_at || new Date().toISOString()),
      };
    });
    return trips.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch {
    return null;
  }
}

export async function deleteTripFromFirestore(tripId: number): Promise<boolean> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return false;

  try {
    await deleteDoc(doc(db, "users", uid, "trips", String(tripId)));
    return true;
  } catch {
    return false;
  }
}

export async function savePreferencesToFirestore(pref: {
  budget_tier: string;
  travel_style: string;
  interests: string[];
  preferred_currency: string;
}): Promise<boolean> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return false;

  try {
    await setDoc(
      doc(db, "users", uid, "settings", "preferences"),
      {
        ...pref,
        updated_at: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function fetchPreferencesFromFirestore(): Promise<Pick<
  TravelPreference,
  "budget_tier" | "travel_style" | "interests" | "preferred_currency"
> | null> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return null;

  try {
    const snap = await getDoc(doc(db, "users", uid, "settings", "preferences"));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      budget_tier: data.budget_tier || "moderate",
      travel_style: data.travel_style || "balanced",
      interests: Array.isArray(data.interests) ? data.interests : ["scenic", "food", "culture"],
      preferred_currency: data.preferred_currency || "INR",
    };
  } catch {
    return null;
  }
}

export async function syncFavoriteToFirestore(fav: FavoritePlace): Promise<boolean> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return false;

  try {
    await setDoc(
      doc(db, "users", uid, "favorites", String(fav.id)),
      {
        id: fav.id,
        trip_id: fav.trip_id,
        place_name: fav.place_name,
        category: fav.category,
        lat: fav.lat,
        lng: fav.lng,
        notes: fav.notes,
        synced_at: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}
