import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase";
import type { FavoritePlace, Trip } from "@/types";

/**
 * Optional best-effort Firestore mirror for users signed in via Firebase Auth.
 * Primary persistence and ownership enforcement remain in FastAPI + SQLAlchemy.
 */
export async function syncTripToFirestore(trip: Trip): Promise<void> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return;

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
        synced_at: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Fail gracefully if Firestore rules/database are not enabled yet
  }
}

export async function syncFavoriteToFirestore(fav: FavoritePlace): Promise<void> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return;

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
  } catch {
    // Fail gracefully if Firestore rules/database are not enabled yet
  }
}
