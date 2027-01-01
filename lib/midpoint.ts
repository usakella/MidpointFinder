import { SETTINGS, pickFairest, score, type Winner } from "./fairness.ts";
import { formatMinutes } from "./format.ts";
import { MEETING_SPOTS, getNeighborhood, type NeighborhoodId, type SpotId } from "./neighborhoods.ts";
import { getTrip, type Mode, type Trip } from "./travel.ts";

export type Traveler = { from: NeighborhoodId; mode: Mode };

/** One row per person, one trip per spot being compared. Null means there is no route. */
export type TripTable = (Trip | null)[][];

/** How many spots we ask Google about for each group. More spots means fewer groups a month. */
export const SPOTS_CHECKED = 12;

type Reachable = { spot: SpotId; trips: Trip[] };
const isReachable = (o: { spot: SpotId; trips: (Trip | null)[] }): o is Reachable => o.trips.every((t) => t !== null);

/**
 * The spots most likely to win, judged by rough estimates. Google's real times
 * then decide between them. Spots someone can't get to are left out.
 */
export function shortlist(people: Traveler[], size = SPOTS_CHECKED): SpotId[] {
  return MEETING_SPOTS.map((n) => ({ spot: n.id, trips: people.map((p) => getTrip(p.from, n.id, p.mode)) }))
    .filter(isReachable)
    .map(score)
    .sort((a, b) => a.longest - b.longest || a.totalMinutes - b.totalMinutes)
    .slice(0, size)
    .map((s) => s.spot);
}

export function sampleTrips(people: Traveler[], spots: SpotId[]): TripTable {
  return people.map((p) => spots.map((spot) => getTrip(p.from, spot, p.mode)));
}

/** Null if there's no spot everyone can get to. */
export function findMidpoint(
  people: Traveler[],
  spots = shortlist(people),
  table = sampleTrips(people, spots),
): Winner<SpotId> | null {
  // Google isn't asked about trips within someone's own neighborhood, so use a short local trip.
  const options = spots
    .map((spot, column) => ({
      spot,
      trips: people.map((p, row) => table[row][column] ?? (p.from === spot ? getTrip(p.from, spot, p.mode) : null)),
    }))
    .filter(isReachable);
  return options.length ? pickFairest(options) : null;
}

/**
 * One plain sentence saying why this spot won. Leave out the times for anything
 * we save, because Google doesn't allow storing them.
 */
export function explain(winner: Winner<SpotId>, withTimes = true): string {
  const name = getNeighborhood(winner.spot).name;
  const longest = formatMinutes(winner.longest);
  const start = `${name} won because its longest trip${withTimes ? `, ${longest},` : ""} is as short as possible`;

  if (winner.decidedBy === "fastest") {
    return `${start}, and everyone's trips are within ${SETTINGS.fineGap} minutes of each other.`;
  }
  if (winner.decidedBy === "nothing-better") {
    return `${start}, and no more even spot was worth the extra travel.`;
  }
  const fastest = getNeighborhood(winner.fastestSpot).name;
  return `${name} won because trips there are more even than at ${fastest}, the fastest spot, and its longest trip${withTimes ? ` (${longest})` : ""} is no more than ${SETTINGS.allowance} minutes longer.`;
}
