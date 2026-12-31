import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";
import type { Point } from "./start.ts";
import type { Mode, Trip } from "./travel.ts";

const URL = "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix";
const MINUTE = 60_000;
/** Google can't plan a drive to arrive by a set time, so assume leaving this long before. */
const DRIVE_LEAD_MINUTES = 30;

type Element = {
  destinationIndex?: number;
  condition?: string;
  duration?: string;
  distanceMeters?: number;
};

export type Start = NeighborhoodId | Point;

const place = (start: Start) => {
  const { lat, lng } = typeof start === "string" ? getNeighborhood(start) : start;
  return { waypoint: { location: { latLng: { latitude: lat, longitude: lng } } } };
};

export function buildRequest(from: Start, to: NeighborhoodId[], mode: Mode, meetAt: Date, now: Date) {
  const base = { origins: [place(from)], destinations: to.map(place) };
  if (mode === "walk") return { ...base, travelMode: "WALK" };

  // Google needs a future time, so an event that is starting now uses the next minute.
  const soon = now.getTime() + MINUTE;
  if (mode === "subway") {
    return {
      ...base,
      travelMode: "TRANSIT",
      arrivalTime: new Date(Math.max(meetAt.getTime(), soon)).toISOString(),
      transitPreferences: { allowedTravelModes: ["SUBWAY"] },
    };
  }
  const leaveAt = meetAt.getTime() - DRIVE_LEAD_MINUTES * MINUTE;
  return {
    ...base,
    travelMode: "DRIVE",
    routingPreference: "TRAFFIC_AWARE_OPTIMAL",
    departureTime: new Date(Math.max(leaveAt, soon)).toISOString(),
  };
}

/** One trip per destination, in order. Null means Google found no route. */
export function readResponse(body: unknown, count: number): (Trip | null)[] {
  if (!Array.isArray(body)) throw new Error("Google Maps sent an unexpected answer.");
  const trips: (Trip | null)[] = Array(count).fill(null);
  for (const element of body as Element[]) {
    const seconds = parseFloat(element.duration ?? "");
    if (element.condition !== "ROUTE_EXISTS" || !Number.isFinite(seconds)) continue;
    trips[element.destinationIndex ?? 0] = {
      minutes: Math.round(seconds / 60),
      miles: Math.round((element.distanceMeters ?? 0) / 160.9344) / 10,
    };
  }
  return trips;
}

/** Someone who picked a neighborhood doesn't need a lookup to that same one. A phone location does. */
export const lookupsFor = (from: Start) => NEIGHBORHOODS.length - (typeof from === "string" ? 1 : 0);

/** Trips to every neighborhood, in order. Null for the one they picked, or if there's no route. */
export async function fetchAllTrips(from: Start, mode: Mode, meetAt: Date, apiKey: string) {
  const others = NEIGHBORHOODS.map((n) => n.id).filter((id) => id !== from);
  const trips = await fetchTrips(from, mode, meetAt, apiKey, others);
  return NEIGHBORHOODS.map((n) => (n.id === from ? null : trips[others.indexOf(n.id)]));
}

/**
 * Costs one lookup per destination. Callers must reserve them first.
 * Errors never include the starting point, because errors end up in logs.
 */
export async function fetchTrips(
  from: Start,
  mode: Mode,
  meetAt: Date,
  apiKey: string,
  to: NeighborhoodId[],
): Promise<(Trip | null)[]> {
  const response = await fetch(URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "destinationIndex,condition,duration,distanceMeters",
    },
    body: JSON.stringify(buildRequest(from, to, mode, meetAt, new Date())),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Google Maps answered with error ${response.status}.`);
  return readResponse(await response.json(), to.length);
}
