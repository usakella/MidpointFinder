import areas from "./starting-areas.json" with { type: "json" };

export type Borough = "Manhattan" | "Brooklyn" | "Queens" | "Bronx" | "Staten Island" | "New Jersey";
export type Neighborhood = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  borough: Borough;
  /** Other names people might search for. */
  aka?: string;
};
/** Any neighborhood someone can start from. */
export type NeighborhoodId = string;

/**
 * Where a group can meet. People can start from anywhere in NEIGHBORHOODS below.
 * Each point sits near the main station or street, because trips are measured to it.
 */
export const MEETING_SPOTS = [
  { id: "williamsburg", name: "Williamsburg", lat: 40.7145, lng: -73.957, borough: "Brooklyn" },
  { id: "downtown-brooklyn", name: "Downtown Brooklyn", lat: 40.6925, lng: -73.987, borough: "Brooklyn" },
  { id: "kips-bay", name: "Kips Bay", lat: 40.7415, lng: -73.979, borough: "Manhattan" },
  { id: "midtown", name: "Midtown", lat: 40.7549, lng: -73.984, borough: "Manhattan", aka: "Times Square" },
  { id: "upper-west-side", name: "Upper West Side", lat: 40.785, lng: -73.976, borough: "Manhattan", aka: "UWS" },
  { id: "upper-east-side", name: "Upper East Side", lat: 40.7735, lng: -73.9595, borough: "Manhattan", aka: "UES" },
  { id: "hells-kitchen", name: "Hell's Kitchen", lat: 40.7635, lng: -73.991, borough: "Manhattan", aka: "Hells Kitchen, Clinton" },
  { id: "east-village", name: "East Village", lat: 40.728, lng: -73.985, borough: "Manhattan" },
  { id: "west-village", name: "West Village", lat: 40.7345, lng: -74.003, borough: "Manhattan" },
  { id: "soho", name: "SoHo", lat: 40.7235, lng: -74.0, borough: "Manhattan" },
  { id: "lower-east-side", name: "Lower East Side", lat: 40.7175, lng: -73.9875, borough: "Manhattan", aka: "LES" },
  { id: "fidi", name: "FiDi", lat: 40.7075, lng: -74.009, borough: "Manhattan", aka: "Financial District" },
  { id: "chelsea", name: "Chelsea", lat: 40.7465, lng: -74.0, borough: "Manhattan" },
  { id: "hudson-yards", name: "Hudson Yards", lat: 40.754, lng: -74.002, borough: "Manhattan" },
  { id: "long-island-city", name: "Long Island City", lat: 40.7455, lng: -73.948, borough: "Queens", aka: "LIC" },
  { id: "union-square", name: "Union Square", lat: 40.7359, lng: -73.9906, borough: "Manhattan" },
  { id: "harlem", name: "Harlem", lat: 40.8075, lng: -73.9454, borough: "Manhattan" },
  { id: "washington-heights", name: "Washington Heights", lat: 40.8495, lng: -73.9336, borough: "Manhattan" },
  { id: "bushwick", name: "Bushwick", lat: 40.7043, lng: -73.921, borough: "Brooklyn" },
  { id: "bed-stuy", name: "Bed-Stuy", lat: 40.6805, lng: -73.9496, borough: "Brooklyn", aka: "Bedford-Stuyvesant, Bedford Stuyvesant" },
  { id: "park-slope", name: "Park Slope", lat: 40.671, lng: -73.983, borough: "Brooklyn" },
  { id: "cobble-hill", name: "Cobble Hill", lat: 40.6879, lng: -73.9986, borough: "Brooklyn" },
  { id: "greenpoint", name: "Greenpoint", lat: 40.7302, lng: -73.9542, borough: "Brooklyn" },
  { id: "bowery", name: "Bowery", lat: 40.7203, lng: -73.9939, borough: "Manhattan" },
  { id: "dutch-kills", name: "Dutch Kills", lat: 40.7529, lng: -73.932, borough: "Queens", aka: "39 Av" },
  { id: "bay-ridge", name: "Bay Ridge", lat: 40.6297, lng: -74.0255, borough: "Brooklyn" },
  { id: "astoria", name: "Astoria", lat: 40.7668, lng: -73.9215, borough: "Queens" },
  { id: "jackson-heights", name: "Jackson Heights", lat: 40.7466, lng: -73.8913, borough: "Queens" },
  { id: "forest-hills", name: "Forest Hills", lat: 40.7217, lng: -73.8445, borough: "Queens" },
  { id: "flushing", name: "Flushing", lat: 40.7596, lng: -73.8301, borough: "Queens" },
  { id: "jamaica", name: "Jamaica", lat: 40.7023, lng: -73.801, borough: "Queens" },
  { id: "fordham", name: "Fordham", lat: 40.8617, lng: -73.8985, borough: "Bronx" },
  { id: "st-george", name: "St. George", lat: 40.6437, lng: -74.0736, borough: "Staten Island", aka: "St George" },
  { id: "jersey-city", name: "Jersey City", lat: 40.7196, lng: -74.0431, borough: "New Jersey", aka: "Downtown Jersey City, Grove Street" },
] as const satisfies Neighborhood[];

/** Usually one of MEETING_SPOTS. Groups who start close together can meet in any neighborhood near them. */
export type SpotId = NeighborhoodId;

/** Everywhere someone can start: the meeting spots, plus the city's own neighborhood list and Jersey City. */
export const NEIGHBORHOODS: Neighborhood[] = [...MEETING_SPOTS, ...(areas as Neighborhood[])];

const BY_ID = new Map(NEIGHBORHOODS.map((n) => [n.id, n]));

export function getNeighborhood(id: NeighborhoodId): Neighborhood {
  const found = BY_ID.get(id);
  if (!found) throw new Error("That neighborhood isn't on the list.");
  return found;
}

const simplify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Best matches first: names that start with what was typed, then any word that does. */
export function searchNeighborhoods(typed: string, limit = 6): Neighborhood[] {
  const query = simplify(typed);
  if (!query) return [];
  const rank = (n: Neighborhood) => {
    const names = [n.name, ...(n.aka?.split(", ") ?? [])].map(simplify);
    if (names.some((name) => name === query)) return 0;
    if (names.some((name) => name.startsWith(query))) return 1;
    return ` ${names.join(" ")} ${simplify(n.borough)}${n.borough === "New Jersey" ? " jersey city nj" : ""}`.includes(` ${query}`) ? 2 : 3;
  };
  return NEIGHBORHOODS.map((n) => ({ n, r: rank(n) }))
    .filter(({ r }) => r < 3)
    .sort((a, b) => a.r - b.r || a.n.name.localeCompare(b.n.name))
    .slice(0, limit)
    .map(({ n }) => n);
}
