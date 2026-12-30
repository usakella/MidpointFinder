/** The 16 pilot neighborhoods, used as starting points and as meeting spots. */
export const NEIGHBORHOODS = [
  { id: "williamsburg", name: "Williamsburg", lat: 40.7145, lng: -73.957, side: "brooklyn" },
  { id: "downtown-brooklyn", name: "Downtown Brooklyn", lat: 40.6925, lng: -73.987, side: "brooklyn" },
  { id: "kips-bay", name: "Kips Bay", lat: 40.7415, lng: -73.979, side: "manhattan" },
  { id: "midtown", name: "Midtown", lat: 40.7549, lng: -73.984, side: "manhattan" },
  { id: "upper-west-side", name: "Upper West Side", lat: 40.785, lng: -73.976, side: "manhattan" },
  { id: "upper-east-side", name: "Upper East Side", lat: 40.7735, lng: -73.9595, side: "manhattan" },
  { id: "hells-kitchen", name: "Hell's Kitchen", lat: 40.7635, lng: -73.991, side: "manhattan" },
  { id: "east-village", name: "East Village", lat: 40.728, lng: -73.985, side: "manhattan" },
  { id: "west-village", name: "West Village", lat: 40.7345, lng: -74.003, side: "manhattan" },
  { id: "soho", name: "SoHo", lat: 40.7235, lng: -74.0, side: "manhattan" },
  { id: "lower-east-side", name: "Lower East Side", lat: 40.7175, lng: -73.9875, side: "manhattan" },
  { id: "fidi", name: "FiDi", lat: 40.7075, lng: -74.009, side: "manhattan" },
  { id: "chelsea", name: "Chelsea", lat: 40.7465, lng: -74.0, side: "manhattan" },
  { id: "hudson-yards", name: "Hudson Yards", lat: 40.754, lng: -74.002, side: "manhattan" },
  { id: "long-island-city", name: "Long Island City", lat: 40.7455, lng: -73.948, side: "queens" },
  { id: "union-square", name: "Union Square", lat: 40.7359, lng: -73.9906, side: "manhattan" },
] as const;

export type Neighborhood = (typeof NEIGHBORHOODS)[number];
export type NeighborhoodId = Neighborhood["id"];

export function getNeighborhood(id: NeighborhoodId): Neighborhood {
  return NEIGHBORHOODS.find((n) => n.id === id)!;
}
