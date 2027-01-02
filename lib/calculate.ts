import { KEPT_FOR_MIDPOINTS, MONTHLY_LOOKUPS, reserve, type Command } from "./allowance.ts";
import { fetchAllTrips, fetchTrips, lookupsFor } from "./google.ts";
import { explain, findMidpoint, sampleTrips, shortlist, walkableSpots, type Traveler, type TripTable } from "./midpoint.ts";
import type { SpotId } from "./neighborhoods.ts";
import type { Point } from "./start.ts";
import { addBusTip, getTrip, quicker, type Trip } from "./travel.ts";

/** `from` is the nearest neighborhood. `exact` is where the phone was, if they shared it. */
export type Person = Traveler & { exact?: Point };

export type Calculation = {
  spot: SpotId;
  /** Safe to save: has no travel times in it. */
  reason: string;
  /** Show these once and never save them. */
  reasonWithTimes: string;
  trips: Trip[];
};
export type Problem = "limit" | "counter" | "google" | "no spot";
export type Answer = { ok: true; result: Calculation } | { ok: false; problem: Problem };

/** Google plans subway trips up to 100 days ahead. */
export const MAX_DAYS_AHEAD = 90;

const startOf = (p: Person) => p.exact ?? p.from;

/** What finding the spot uses: one lookup per spot, plus walking times if they start close together. The bus tip is counted separately. */
export function lookupsNeeded(people: Person[], spots = shortlist(people)): number {
  return people.reduce((sum, p) => sum + lookupsFor(startOf(p), spots) + lookupsFor(startOf(p), walkableSpots(p, people, spots)), 0);
}

type Google = { apiKey: string; db: Command };
type ByBus = (p: Person, spot: SpotId) => Promise<Trip | null>;

const sampleBus: ByBus = async (p, spot) => getTrip(p.from, spot, "subway-bus");

/** Costs what lookupsNeeded says. Callers must reserve it first. */
function fetchTable(people: Person[], spots: SpotId[], meetAt: Date, apiKey: string): Promise<TripTable> {
  return Promise.all(
    people.map(async (p) => {
      const start = startOf(p);
      const walkTo = walkableSpots(p, people, spots).filter((spot) => spot !== start);
      const [rides, walks] = await Promise.all([
        fetchAllTrips(start, p.from, p.mode, meetAt, apiKey, spots),
        walkTo.length ? fetchTrips(start, "walk", meetAt, apiKey, walkTo) : [],
      ]);
      return spots.map((spot, column) => quicker(rides[column], walks[walkTo.indexOf(spot)] ?? null));
    }),
  );
}

/** `google` is null when the app is set to use sample times. */
export async function calculate(
  people: Person[],
  meetAt: Date,
  google: { apiKey: string | null; db: Command } | null,
): Promise<Answer> {
  const spots = shortlist(people);
  if (spots.length === 0) return { ok: false, problem: "no spot" };
  if (!google) return withTips(answer(people, spots, sampleTrips(people, spots)), people, sampleBus);
  const { apiKey, db } = google;
  if (!apiKey) return problem("google", "The Google key isn't set up.");

  try {
    if (!(await reserve(lookupsNeeded(people, spots), db))) return { ok: false, problem: "limit" };
  } catch (error) {
    return problem("counter", error);
  }
  try {
    return await withTips(answer(people, spots, await fetchTable(people, spots, meetAt, apiKey)), people, googleBus(meetAt, { apiKey, db }));
  } catch (error) {
    return problem("google", error);
  }
}

const SPARE = { name: "google-lookups", limit: MONTHLY_LOOKUPS - KEPT_FOR_MIDPOINTS };

/**
 * Fresh trips to a midpoint that's already chosen, for someone else in the group. Google's times can't be
 * saved, so we ask again. Only `viewer` gets the bus tip, to keep this small. Null if it can't be done.
 */
export async function tripsTo(
  people: Person[],
  viewer: number,
  spot: SpotId,
  meetAt: Date,
  google: { apiKey: string | null; db: Command } | null,
): Promise<(Trip | null)[] | null> {
  try {
    let table = sampleTrips(people, [spot]);
    if (google) {
      const { apiKey, db } = google;
      if (!apiKey) throw new Error("The Google key isn't set up.");
      const needed = lookupsNeeded(people, [spot]);
      if (needed > 0 && !(await reserve(needed, db, new Date(), SPARE))) return null;
      table = await fetchTable(people, [spot], meetAt, apiKey);
    }
    const trips = table.map(([trip], i) => trip ?? (people[i].from === spot ? getTrip(spot, spot, people[i].mode) : null));
    const byBus = google?.apiKey ? googleBus(meetAt, { apiKey: google.apiKey, db: google.db }, SPARE) : sampleBus;
    return await Promise.all(trips.map((trip, i) => (trip && i === viewer ? withTip(trip, people[i], spot, byBus) : trip)));
  } catch (error) {
    console.error("Times failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

const googleBus = (meetAt: Date, { apiKey, db }: Google, counter?: typeof SPARE): ByBus => async (p, spot) => {
  const start = startOf(p);
  const needed = lookupsFor(start, [spot]);
  if (needed === 0 || !(await reserve(needed, db, new Date(), counter))) return null;
  return (await fetchAllTrips(start, p.from, "subway-bus", meetAt, apiKey, [spot]))[0];
};

/**
 * Tells someone who picked Subway if the bus would be quicker to the spot we chose. It never
 * changes the spot, and if it can't be checked, the trip is shown without it.
 */
async function withTip(trip: Trip, person: Person, spot: SpotId, byBus: ByBus): Promise<Trip> {
  if (person.mode !== "subway" || trip.onFoot) return trip;
  try {
    return addBusTip(trip, await byBus(person, spot));
  } catch {
    console.error("Couldn't check the bus.");
    return trip;
  }
}

async function withTips(found: Answer, people: Person[], byBus: ByBus): Promise<Answer> {
  if (!found.ok) return found;
  const { spot, trips } = found.result;
  const tipped = await Promise.all(trips.map((trip, i) => withTip(trip, people[i], spot, byBus)));
  return { ok: true, result: { ...found.result, trips: tipped } };
}

/** The log gets our own short messages, which never include a location. */
function problem(kind: Problem, error: unknown): Answer {
  console.error("Midpoint failed:", kind, error instanceof Error ? error.message : error);
  return { ok: false, problem: kind };
}

function answer(people: Person[], spots: SpotId[], table: TripTable): Answer {
  const winner = findMidpoint(people, spots, table);
  if (!winner) return { ok: false, problem: "no spot" };
  return {
    ok: true,
    result: {
      spot: winner.spot,
      reason: explain(winner, false),
      reasonWithTimes: explain(winner),
      trips: winner.trips,
    },
  };
}
