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
  // Staying in your own neighborhood still takes a few minutes, whatever the source says.
  const options = NEIGHBORHOODS.map((n, column) => ({
    spot: n.id,
    trips: people.map((p, row) => (p.from === n.id ? getTrip(p.from, n.id, p.mode) : table[row][column])),
  }));
  // A spot someone can't get to isn't a fair meeting spot.
  const reachable = options.filter(
    (o): o is { spot: NeighborhoodId; trips: Trip[] } => o.trips.every((t) => t !== null),
  );
  return pickFairest(reachable);
}

/** One plain sentence saying why this spot won. */
export function explain(winner: Winner<NeighborhoodId>): string {
  const name = getNeighborhood(winner.spot).name;
  const longest = formatMinutes(winner.longest);
  const start = `${name} won because its longest trip, ${longest}, is as short as possible`;

  if (winner.decidedBy === "fastest") {
    return `${start}, and everyone's trips are within ${SETTINGS.fineGap} minutes of each other.`;
  }
  if (winner.decidedBy === "nothing-better") {
    return `${start}, and no more even spot was worth the extra travel.`;
  }
  const fastest = getNeighborhood(winner.fastestSpot).name;
  return `${name} won because trips there are more even than at ${fastest}, the fastest spot, and its longest trip (${longest}) is no more than ${SETTINGS.allowance} minutes longer.`;
}
