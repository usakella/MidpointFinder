import { getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";
import type { Mode } from "./travel.ts";

/** Links that open Google Maps. They only ever contain the midpoint, never where someone starts. */

export const SEARCHES = [
  { id: "drinks", label: "Grab drinks", what: "bars" },
  { id: "restaurant", label: "Eat at a restaurant", what: "restaurants" },
  { id: "activity", label: "Do an activity", what: "things to do" },
];

export function searchLink(spot: NeighborhoodId, what: string): string {
  const query = `${what} in ${getNeighborhood(spot).name}, New York`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const TRAVEL_MODES: Record<Mode, string> = { subway: "transit", car: "driving", walk: "walking" };

/** Google Maps starts the route from wherever the person is. */
export function routeLink(spot: NeighborhoodId, mode: Mode): string {
  const { lat, lng } = getNeighborhood(spot);
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${TRAVEL_MODES[mode]}`;
}
