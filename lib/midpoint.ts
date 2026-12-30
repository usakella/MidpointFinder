import { pickFairest, type Winner } from "./fairness.ts";
import { formatMinutes, roundMinutes } from "./format.ts";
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

  if (winner.decidedBy === "longest") {
    return `${name} won because its longest trip, ${longest}, is clearly shorter than the longest trip to any other spot we compared.`;
  }

  // Compare the rounded numbers, so this matches the trip list on screen.
  const shownGap = roundMinutes(winner.longest) - roundMinutes(winner.longest - winner.gap);
  const apart = shownGap === 0 ? "about equal" : `about ${shownGap} min apart`;
  const limit = `its longest trip, ${longest}, is within 5 minutes of the best possible`;

  return winner.decidedBy === "gap"
    ? `${name} won because everyone's trips are the most even there (${apart}), and ${limit}.`
    : `${name} won because it tied for the most even trips (${apart}) with the least total travel time, and ${limit}.`;
}
