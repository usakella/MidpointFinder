import { pickFairest, type Winner } from "./fairness.ts";
import { formatMinutes, roundMinutes } from "./format.ts";
import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";
import { getTrip, type Mode } from "./travel.ts";

export type Traveler = { from: NeighborhoodId; mode: Mode };

export function findMidpoint(people: Traveler[]): Winner<NeighborhoodId> {
  return pickFairest(
    NEIGHBORHOODS.map((n) => ({
      spot: n.id,
      trips: people.map((p) => getTrip(p.from, n.id, p.mode)),
    })),
  );
}

/** One plain sentence saying why this spot won. */
export function explain(winner: Winner<NeighborhoodId>): string {
  const name = getNeighborhood(winner.spot).name;
  const longest = formatMinutes(winner.longest);

  if (winner.decidedBy === "longest") {
    return `${name} won because its longest trip, ${longest}, is clearly shorter than the longest trip to any of the other ${NEIGHBORHOODS.length - 1} spots.`;
  }

  // Compare the rounded numbers, so this matches the trip list on screen.
  const shownGap = roundMinutes(winner.longest) - roundMinutes(winner.longest - winner.gap);
  const apart = shownGap === 0 ? "about equal" : `about ${shownGap} min apart`;
  const limit = `its longest trip, ${longest}, is within 5 minutes of the best possible`;

  return winner.decidedBy === "gap"
    ? `${name} won because everyone's trips are the most even there (${apart}), and ${limit}.`
    : `${name} won because it tied for the most even trips (${apart}) with the least total travel time, and ${limit}.`;
}
