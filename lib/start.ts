import { NEIGHBORHOODS, type NeighborhoodId } from "./neighborhoods.ts";
import { milesBetween } from "./travel.ts";

export type Point = { lat: number; lng: number };

/** Farther than this from every listed neighborhood is outside the New York area. */
const MAX_MILES = 10;

/** About one city block. Enough for travel times, without keeping someone's doorstep. */
export const blurPoint = (p: Point): Point => ({
  lat: Math.round(p.lat * 1000) / 1000,
  lng: Math.round(p.lng * 1000) / 1000,
});

/** The closest listed neighborhood, or null if the point isn't in or near New York City. */
export function nearestNeighborhood(p: Point): NeighborhoodId | null {
  let best: { id: NeighborhoodId; miles: number } | null = null;
  for (const n of NEIGHBORHOODS) {
    const miles = milesBetween(p, n);
    if (!best || miles < best.miles) best = { id: n.id, miles };
  }
  return best && best.miles <= MAX_MILES ? best.id : null;
}
