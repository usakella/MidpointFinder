import { getNeighborhood, type SpotId } from "./neighborhoods.ts";
import type { Mode } from "./travel.ts";

/** Links that open Google Maps. They only ever contain the midpoint, never where someone starts. */

export const SEARCHES = [
  { id: "drinks", label: "Grab drinks", what: "bars" },
  { id: "restaurant", label: "Eat at a restaurant", what: "restaurants" },
  { id: "activity", label: "Do an activity", what: "things to do" },
];

export function searchLink(spot: SpotId, what: string): string {
  const { name, borough } = getNeighborhood(spot);
  // Manhattan and New Jersey already say enough. Elsewhere the borough avoids mix-ups.
  const where = borough === "New Jersey" ? "NJ" : borough === "Manhattan" ? "New York" : `${borough}, New York`;
  const query = `${what} in ${name}, ${where}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const TRAVEL_MODES: Record<Mode, string> = { subway: "transit", "subway-bus": "transit", car: "driving", walk: "walking" };

/** Google Maps starts the route from wherever the person is. */
export function routeLink(spot: SpotId, mode: Mode): string {
  const { lat, lng } = getNeighborhood(spot);
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${TRAVEL_MODES[mode]}`;
}
