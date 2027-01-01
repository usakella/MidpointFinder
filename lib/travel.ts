import { getNeighborhood, type Borough, type NeighborhoodId } from "./neighborhoods.ts";

/**
 * ROUGH ESTIMATES from distance, not real routes. Do not plan a trip with them.
 * They do two jobs: choosing which spots are worth asking Google about, and
 * standing in for Google when live times are switched off.
 */

export type Mode = "subway" | "subway-bus" | "car" | "walk";
export type Trip = { minutes: number; miles: number };
export const MODES: Mode[] = ["subway", "subway-bus", "car", "walk"];

/** Getting around inside one neighborhood. */
const LOCAL_TRIP: Trip = { minutes: 5, miles: 0.3 };

const LONG_ISLAND: Borough[] = ["Brooklyn", "Queens"];

/** Extra train minutes for changing lines or crossing water between two boroughs. */
function trainExtra(a: Borough, b: Borough): number {
  if (a === b) return 0;
  const pair = [a, b];
  if (pair.includes("Staten Island")) return 30;
  if (pair.includes("New Jersey")) return pair.includes("Manhattan") ? 5 : 12;
  if (pair.includes("Manhattan")) return 0;
  return 8;
}

/** Null when there's no sensible way to make the trip, like walking across the Hudson. */
export function getTrip(from: NeighborhoodId, to: NeighborhoodId, mode: Mode): Trip | null {
  if (from === to) return LOCAL_TRIP;
  const [a, b] = [getNeighborhood(from), getNeighborhood(to)];
  const straight = Math.hypot((a.lat - b.lat) * 69, (a.lng - b.lng) * 52.3);
  const overWater = a.borough !== b.borough && !(LONG_ISLAND.includes(a.borough) && LONG_ISLAND.includes(b.borough));
  const noFootpath = a.borough !== b.borough && [a.borough, b.borough].some((x) => x === "New Jersey" || x === "Staten Island");

  let minutes: number;
  if (mode === "walk") {
    if (noFootpath) return null;
    minutes = straight * 24 + (overWater ? 15 : 0);
  } else if (mode === "car") {
    // Slow to get going, but long trips use highways, so each extra mile adds less.
    minutes = 8 + straight * 3.6 + (overWater ? 3 : 0);
  } else {
    const train = 9 + straight * 4.2 + trainExtra(a.borough, b.borough);
    const bus = 10 + straight * 6 + (overWater ? 15 : 0);
    minutes = mode === "subway-bus" ? Math.min(train, bus) : train;
  }
  return { minutes: Math.max(5, Math.round(minutes)), miles: Math.max(0.1, Math.round(straight * 12) / 10) };
}
