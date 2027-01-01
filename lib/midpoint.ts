import { SETTINGS, pickFairest, score, type Option, type Winner as Fairest } from "./fairness.ts";
import { formatMinutes } from "./format.ts";
import { MEETING_SPOTS, NEIGHBORHOODS, getNeighborhood, type NeighborhoodId, type SpotId } from "./neighborhoods.ts";
import { getTrip, milesBetween, quicker, type Mode, type Trip } from "./travel.ts";

export type Traveler = { from: NeighborhoodId; mode: Mode };

/** One row per person, one trip per spot being compared. Null means there is no route. */
export type TripTable = (Trip | null)[][];

/** `insteadOf` is the spot that scored better on time, but would have taken people out of their way. */
export type Winner = Fairest<SpotId> & { insteadOf?: SpotId };

/** How many spots we ask Google about for each group. More spots means fewer groups a month. */
export const SPOTS_CHECKED = 15;
/** A close group: everyone starts within this many miles of each other. */
export const CLOSE_MILES = 2;
/** In a close group, spots this near are also checked on foot for people taking a train or bus. */
export const WALKABLE_MILES = 1;
/** We avoid an out-of-the-way spot unless it shortens the longest trip by more than this many minutes. */
export const DETOUR_MINUTES = 5;
/** Out of a close group's shortlist, how many places are kept for spots outside their area. */
const KEPT_FOR_OUTSIDE = 5;

/** Miles between the two people who start farthest apart. */
function spread(people: Traveler[]): number {
  const starts = people.map((p) => getNeighborhood(p.from));
  return Math.max(...starts.flatMap((a) => starts.map((b) => milesBetween(a, b))));
}

const isClose = (people: Traveler[]) => spread(people) <= CLOSE_MILES;

/** True if nobody would travel farther than the group already is from each other. */
export function isOnTheWay(people: Traveler[], spot: SpotId): boolean {
  const most = spread(people) + 0.05;
  return people.every((p) => milesBetween(getNeighborhood(p.from), getNeighborhood(spot)) <= most);
}

/** The meeting spots, plus every neighborhood around a close group, including their own. */
export function candidates(people: Traveler[]): SpotId[] {
  const usual: SpotId[] = MEETING_SPOTS.map((s) => s.id);
  if (!isClose(people)) return usual;
  const around = NEIGHBORHOODS.map((n) => n.id).filter((id) => isOnTheWay(people, id));
  return [...new Set([...usual, ...around])];
}

/** The spots worth checking on foot for someone who picked a train or bus. None unless the group is close. */
export function walkableSpots(person: Traveler, people: Traveler[], spots: SpotId[]): SpotId[] {
  if (person.mode === "car" || person.mode === "walk" || !isClose(people)) return [];
  const start = getNeighborhood(person.from);
  return spots.filter((spot) => milesBetween(start, getNeighborhood(spot)) <= WALKABLE_MILES);
}

type Reachable = Option<SpotId>;
const isReachable = (o: { spot: SpotId; trips: (Trip | null)[] }): o is Reachable => o.trips.every((t) => t !== null);

export function sampleTrips(people: Traveler[], spots: SpotId[]): TripTable {
  return people.map((p) => {
    const walkable = new Set(walkableSpots(p, people, spots));
    return spots.map((spot) => {
      const trip = getTrip(p.from, spot, p.mode);
      return walkable.has(spot) && spot !== p.from ? quicker(trip, getTrip(p.from, spot, "walk")) : trip;
    });
  });
}

/**
 * The spots most likely to win, judged by rough estimates. Google's real times
 * then decide between them. Spots someone can't get to are left out.
 */
export function shortlist(people: Traveler[], size = SPOTS_CHECKED): SpotId[] {
  const spots = candidates(people);
  const table = sampleTrips(people, spots);
  const ranked = spots
    .map((spot, i) => ({ spot, trips: table.map((row) => row[i]) }))
    .filter(isReachable)
    .map(score)
    .sort((a, b) => a.longest - b.longest || a.totalMinutes - b.totalMinutes)
    .map((s) => s.spot);
  if (!isClose(people)) return ranked.slice(0, size);
  const around = ranked.filter((spot) => isOnTheWay(people, spot)).slice(0, size - KEPT_FOR_OUTSIDE);
  return [...around, ...ranked.filter((spot) => !around.includes(spot))].slice(0, size);
}

/** Null if there's no spot everyone can get to. */
export function findMidpoint(
  people: Traveler[],
  spots = shortlist(people),
  table = sampleTrips(people, spots),
): Winner | null {
  // Google isn't asked about trips within someone's own neighborhood, so use a short local trip.
  const options = spots
    .map((spot, column) => ({
      spot,
      trips: people.map((p, row) => table[row][column] ?? (p.from === spot ? getTrip(p.from, spot, p.mode) : null)),
    }))
    .filter(isReachable);
  if (options.length === 0) return null;

  const fairest = pickFairest(options);
  if (isOnTheWay(people, fairest.spot)) return fairest;
  // Common sense: don't send people out of their way unless it really saves time.
  const onTheWay = options.filter((o) => isOnTheWay(people, o.spot));
  if (onTheWay.length === 0) return fairest;
  const nearer = pickFairest(onTheWay);
  const quickEnough = nearer.longest <= fairest.longest + DETOUR_MINUTES;
  const evenEnough = nearer.gap <= Math.max(SETTINGS.fineGap, fairest.gap);
  return quickEnough && evenEnough ? { ...nearer, insteadOf: fairest.spot } : fairest;
}

/**
 * One plain sentence saying why this spot won. Leave out the times for anything
 * we save, because Google doesn't allow storing them.
 */
export function explain(winner: Winner, withTimes = true): string {
  const name = getNeighborhood(winner.spot).name;
  const longest = formatMinutes(winner.longest);
  if (winner.insteadOf) {
    const other = getNeighborhood(winner.insteadOf).name;
    return `${name} won because nobody has to go out of their way, and its longest trip${withTimes ? `, ${longest},` : ""} is no more than ${DETOUR_MINUTES} minutes longer than at ${other}.`;
  }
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
