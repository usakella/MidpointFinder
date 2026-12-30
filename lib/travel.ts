import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";

/**
 * SAMPLE DATA. Believable, but not real routes. Do not plan a trip with it.
 *
 * Subway minutes are written by hand, door to door. Walking and car trips are
 * estimated from distance, going over a bridge whenever a river is in the way.
 */

export type Mode = "subway" | "car" | "walk";
export type Trip = { minutes: number; miles: number };

/** Each row lists minutes to the neighborhoods that come after it in the list. */
const SUBWAY_MINUTES: number[][] = [
  /* Williamsburg      */ [28, 28, 34, 45, 40, 38, 18, 26, 27, 20, 32, 29, 38, 20, 20],
  /* Downtown Brooklyn */ [30, 32, 42, 38, 36, 25, 24, 20, 21, 14, 28, 33, 30, 22],
  /* Kips Bay          */ [17, 32, 20, 26, 16, 24, 19, 24, 24, 20, 25, 21, 10],
  /* Midtown           */ [19, 18, 13, 21, 19, 20, 22, 26, 15, 15, 16, 14],
  /* Upper West Side   */ [29, 16, 33, 24, 29, 33, 32, 20, 21, 32, 28],
  /* Upper East Side   */ [26, 23, 31, 25, 30, 29, 28, 29, 22, 20],
  /* Hell's Kitchen    */ [27, 18, 22, 27, 27, 14, 14, 23, 22],
  /* East Village      */ [17, 14, 13, 20, 19, 27, 28, 12],
  /* West Village      */ [13, 18, 18, 11, 19, 27, 14],
  /* SoHo              */ [14, 14, 16, 23, 28, 13],
  /* Lower East Side   */ [17, 21, 29, 30, 18],
  /* FiDi              */ [21, 26, 32, 18],
  /* Chelsea           */ [15, 24, 14],
  /* Hudson Yards      */ [22, 22],
  /* Long Island City  */ [24],
  /* Union Square      */ [],
];

type Point = { lat: number; lng: number };

/** River crossings: the point on each bank. */
const CROSSINGS: { sides: [string, string]; ends: [Point, Point]; carOnly?: boolean }[] = [
  // Williamsburg Bridge
  { sides: ["manhattan", "brooklyn"], ends: [{ lat: 40.7165, lng: -73.982 }, { lat: 40.7105, lng: -73.961 }] },
  // Manhattan Bridge
  { sides: ["manhattan", "brooklyn"], ends: [{ lat: 40.7155, lng: -73.995 }, { lat: 40.699, lng: -73.986 }] },
  // Brooklyn Bridge
  { sides: ["manhattan", "brooklyn"], ends: [{ lat: 40.7125, lng: -74.004 }, { lat: 40.6985, lng: -73.988 }] },
  // Queensboro Bridge
  { sides: ["manhattan", "queens"], ends: [{ lat: 40.7605, lng: -73.963 }, { lat: 40.7505, lng: -73.941 }] },
  // Queens-Midtown Tunnel
  { sides: ["manhattan", "queens"], ends: [{ lat: 40.746, lng: -73.974 }, { lat: 40.743, lng: -73.953 }], carOnly: true },
  // Pulaski Bridge
  { sides: ["brooklyn", "queens"], ends: [{ lat: 40.737, lng: -73.953 }, { lat: 40.7415, lng: -73.951 }] },
];

/** Streets are never a straight line, so trips are longer than the map distance. */
const STREET_FACTOR = 1.2;
/** Getting around inside one neighborhood. */
const LOCAL_TRIP: Trip = { minutes: 5, miles: 0.3 };

function straightMiles(a: Point, b: Point): number {
  const north = (a.lat - b.lat) * 69;
  const east = (a.lng - b.lng) * 52.3;
  return Math.hypot(north, east);
}

function streetMiles(from: NeighborhoodId, to: NeighborhoodId, mode: Mode): number {
  const a = getNeighborhood(from);
  const b = getNeighborhood(to);
  if (a.side === b.side) return straightMiles(a, b) * STREET_FACTOR;

  const options = CROSSINGS.filter(
    (c) => c.sides.includes(a.side) && c.sides.includes(b.side) && (mode === "car" || !c.carOnly),
  ).map((c) => {
    const [aBank, bBank] = c.sides[0] === a.side ? c.ends : [c.ends[1], c.ends[0]];
    return (
      (straightMiles(a, aBank) + straightMiles(bBank, b)) * STREET_FACTOR +
      straightMiles(aBank, bBank)
    );
  });
  return Math.min(...options);
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

export function getTrip(from: NeighborhoodId, to: NeighborhoodId, mode: Mode): Trip {
  if (from === to) return LOCAL_TRIP;

  if (mode === "subway") {
    const i = NEIGHBORHOODS.findIndex((n) => n.id === from);
    const j = NEIGHBORHOODS.findIndex((n) => n.id === to);
    const [first, second] = i < j ? [i, j] : [j, i];
    // Trains run under the river, so they skip the bridge detour.
    const miles = straightMiles(NEIGHBORHOODS[i], NEIGHBORHOODS[j]) * 1.25;
    return { minutes: SUBWAY_MINUTES[first][second - first - 1], miles: oneDecimal(miles) };
  }

  const miles = streetMiles(from, to, mode);
  // Walking is 3 miles an hour. Cars average 12, plus 5 minutes to get going.
  const minutes = mode === "walk" ? miles * 20 : 5 + miles * 5;
  return { minutes: Math.round(minutes), miles: oneDecimal(miles) };
}
