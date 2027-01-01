import { getNeighborhood, type Borough, type NeighborhoodId, type SpotId } from "./neighborhoods.ts";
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

/** PATH and the Staten Island Railway are listed as rail, not subway, so those places need both. */
const NEEDS_RAIL: Borough[] = ["New Jersey", "Staten Island"];
const needsRail = (id: NeighborhoodId) => NEEDS_RAIL.includes(getNeighborhood(id).borough);

export function buildRequest(from: Start, to: NeighborhoodId[], mode: Mode, meetAt: Date, now: Date, rail = false) {
  const base = { origins: [place(from)], destinations: to.map(place) };
  if (mode === "walk") return { ...base, travelMode: "WALK" };

  // Google needs a future time, so an event that is starting now uses the next minute.
  const soon = now.getTime() + MINUTE;
  if (mode === "subway" || mode === "subway-bus") {
    return {
      ...base,
      travelMode: "TRANSIT",
      arrivalTime: new Date(Math.max(meetAt.getTime(), soon)).toISOString(),
      transitPreferences: { allowedTravelModes: [rail ? "RAIL" : "SUBWAY", ...(mode === "subway-bus" ? ["BUS"] : [])] },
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
export const lookupsFor = (from: Start, spots: SpotId[]) => spots.filter((spot) => spot !== from).length;

/**
 * Trips to each spot, in order. Null for the one they picked, or if there's no route.
 * `near` is the neighborhood they're starting from, or the closest one to their phone.
 */
export async function fetchAllTrips(
  from: Start,
  near: NeighborhoodId,
  mode: Mode,
  meetAt: Date,
  apiKey: string,
  spots: SpotId[],
): Promise<(Trip | null)[]> {
  const others = spots.filter((spot) => spot !== from);
  const byTrain = mode === "subway" || mode === "subway-bus";
  const usesRail = (spot: SpotId) => byTrain && (needsRail(near) || needsRail(spot));
  const found = new Map<SpotId, Trip | null>();
  await Promise.all(
    [true, false].map(async (rail) => {
      const to = others.filter((spot) => usesRail(spot) === rail);
      if (to.length === 0) return;
      const trips = await fetchTrips(from, mode, meetAt, apiKey, to, rail);
      to.forEach((spot, i) => found.set(spot, trips[i]));
    }),
  );
  return spots.map((spot) => found.get(spot) ?? null);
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
  rail = false,
): Promise<(Trip | null)[]> {
  const response = await fetch(URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "destinationIndex,condition,duration,distanceMeters",
    },
    body: JSON.stringify(buildRequest(from, to, mode, meetAt, new Date(), rail)),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Google Maps answered with error ${response.status}.`);
  return readResponse(await response.json(), to.length);
}

export type Route = { minutes: number; lines: string[] };
type TransitStep = { transitDetails?: { transitLine?: { name?: string; nameShort?: string; vehicle?: { type?: string } } } };

/** One transit trip with the trains and buses it uses, like "L (SUBWAY)". Only for the private check page. */
export async function fetchRoute(from: NeighborhoodId, to: NeighborhoodId, mode: Mode, meetAt: Date, apiKey: string): Promise<Route | null> {
  const { origins, destinations, ...options } = buildRequest(from, [to], mode, meetAt, new Date(), needsRail(from) || needsRail(to));
  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "routes.duration,routes.legs.steps.transitDetails.transitLine",
    },
    body: JSON.stringify({ ...options, origin: origins[0].waypoint, destination: destinations[0].waypoint }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Google Maps answered with error ${response.status}.`);
  const { routes } = (await response.json()) as { routes?: { duration: string; legs?: { steps?: TransitStep[] }[] }[] };
  if (!routes?.length) return null;
  const lines = (routes[0].legs ?? [])
    .flatMap((leg) => leg.steps ?? [])
    .flatMap(({ transitDetails }) => {
      const line = transitDetails?.transitLine;
      return line ? [`${line.nameShort ?? line.name ?? "Unnamed"} (${line.vehicle?.type ?? "unknown"})`] : [];
    });
  return { minutes: Math.round(parseFloat(routes[0].duration) / 60), lines };
}
