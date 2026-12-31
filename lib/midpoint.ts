import { SETTINGS, pickFairest, type Winner } from "./fairness.ts";
import { formatMinutes } from "./format.ts";
import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";
import { getTrip, type Mode, type Trip } from "./travel.ts";

export type Traveler = { from: NeighborhoodId; mode: Mode };

/** One row per person, one trip per neighborhood. Null means there is no route. */
export type TripTable = (Trip | null)[][];

export function sampleTrips(people: Traveler[]): TripTable {
  return people.map((p) => NEIGHBORHOODS.map((n) => getTrip(p.from, n.id, p.mode)));
}

export function findMidpoint(people: Traveler[], table = sampleTrips(people)): Winner<NeighborhoodId> {
  // Google isn't asked about trips within someone's own neighborhood, so use a short local trip.
  const options = NEIGHBORHOODS.map((n, column) => ({
    spot: n.id,
    trips: people.map((p, row) => table[row][column] ?? (p.from === n.id ? getTrip(p.from, n.id, p.mode) : null)),
  }));
  // A spot someone can't get to isn't a fair meeting spot.
  const reachable = options.filter(
    (o): o is { spot: NeighborhoodId; trips: Trip[] } => o.trips.every((t) => t !== null),
  );
  return pickFairest(reachable);
}

/**
 * One plain sentence saying why this spot won. Leave out the times for anything
 * we save, because Google doesn't allow storing them.
 */
export function explain(winner: Winner<NeighborhoodId>, withTimes = true): string {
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
