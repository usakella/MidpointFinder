import { reserve, type Command } from "./allowance.ts";
import { fetchAllTrips, fetchTrips, lookupsFor } from "./google.ts";
import { explain, findMidpoint, sampleTrips, shortlist, walkableSpots, type Traveler, type TripTable } from "./midpoint.ts";
import type { SpotId } from "./neighborhoods.ts";
import type { Point } from "./start.ts";
import { quicker, type Trip } from "./travel.ts";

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

/** Every lookup this group will use: one per spot, plus walking times if they start close together. */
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
  if (!google) return answer(people, spots, sampleTrips(people, spots));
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
    return answer(people, spots, table);
  } catch (error) {
    return problem("google", error);
  }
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
