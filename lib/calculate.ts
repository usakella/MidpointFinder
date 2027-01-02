import { reserve, type Command } from "./allowance.ts";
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

/** `google` is null when the app is set to use sample times. */
export async function calculate(
  people: Person[],
  meetAt: Date,
  google: { apiKey: string | null; db: Command } | null,
): Promise<Answer> {
  const spots = shortlist(people);
  if (spots.length === 0) return { ok: false, problem: "no spot" };
  if (!google) {
    return withTips(answer(people, spots, sampleTrips(people, spots)), people, async (p, spot) => getTrip(p.from, spot, "subway-bus"));
  }
  const { apiKey, db } = google;
  if (!apiKey) return problem("google", "The Google key isn't set up.");

  try {
    if (!(await reserve(lookupsNeeded(people, spots), db))) return { ok: false, problem: "limit" };
  } catch (error) {
    return problem("counter", error);
  }
  try {
    const table = await Promise.all(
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
    return await withTips(answer(people, spots, table), people, async (p, spot) => {
      const start = startOf(p);
      const needed = lookupsFor(start, [spot]);
      if (needed === 0 || !(await reserve(needed, db))) return null;
      return (await fetchAllTrips(start, p.from, "subway-bus", meetAt, apiKey, [spot]))[0];
    });
  } catch (error) {
    return problem("google", error);
  }
}

/**
 * Tells people who picked Subway if the bus would be quicker to the spot we chose. It never
 * changes the spot, and if it can't be checked, the result is shown without it.
 */
async function withTips(found: Answer, people: Person[], byBus: (p: Person, spot: SpotId) => Promise<Trip | null>): Promise<Answer> {
  if (!found.ok) return found;
  const { spot, trips } = found.result;
  const tipped = await Promise.all(
    trips.map(async (trip, i) => {
      if (people[i].mode !== "subway" || trip.onFoot) return trip;
      try {
        return addBusTip(trip, await byBus(people[i], spot));
      } catch {
        console.error("Couldn't check the bus.");
        return trip;
      }
    }),
  );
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
