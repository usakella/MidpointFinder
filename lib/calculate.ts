import { reserve, type Command } from "./allowance.ts";
import { fetchAllTrips, lookupsFor } from "./google.ts";
import { explain, findMidpoint, sampleTrips, type Traveler, type TripTable } from "./midpoint.ts";
import type { DecidedBy } from "./fairness.ts";
import type { NeighborhoodId } from "./neighborhoods.ts";
import type { Point } from "./start.ts";
import type { Trip } from "./travel.ts";

/** `from` is the nearest neighborhood. `exact` is where the phone was, if they shared it. */
export type Person = Traveler & { exact?: Point };

export type Calculation = {
  spot: NeighborhoodId;
  decidedBy: DecidedBy;
  /** Safe to save: has no travel times in it. */
  reason: string;
  /** Show these once and never save them. */
  reasonWithTimes: string;
  trips: Trip[];
};
export type Problem = "limit" | "counter" | "google";
export type Answer = { ok: true; result: Calculation } | { ok: false; problem: Problem };

/** Google plans subway trips up to 100 days ahead. */
export const MAX_DAYS_AHEAD = 90;

/** `google` is null when the app is set to use sample times. */
export async function calculate(
  people: Person[],
  meetAt: Date,
  google: { apiKey: string | null; db: Command } | null,
): Promise<Answer> {
  if (!google) return answer(people, sampleTrips(people));
  const { apiKey, db } = google;
  if (!apiKey) return problem("google", "The Google key isn't set up.");

  const starts = people.map((p) => p.exact ?? p.from);
  try {
    const lookups = starts.reduce((sum, start) => sum + lookupsFor(start), 0);
    if (!(await reserve(lookups, db))) return { ok: false, problem: "limit" };
  } catch (error) {
    return problem("counter", error);
  }
  try {
    const table = await Promise.all(people.map((p, i) => fetchAllTrips(starts[i], p.mode, meetAt, apiKey)));
    return answer(people, table);
  } catch (error) {
    return problem("google", error);
  }
}

/** The log gets our own short messages, which never include a location. */
function problem(kind: Problem, error: unknown): Answer {
  console.error("Midpoint failed:", kind, error instanceof Error ? error.message : error);
  return { ok: false, problem: kind };
}

function answer(people: Person[], table: TripTable): Answer {
  const winner = findMidpoint(people, table);
  return {
    ok: true,
    result: {
      spot: winner.spot,
      decidedBy: winner.decidedBy,
      reason: explain(winner, false),
      reasonWithTimes: explain(winner),
      trips: winner.trips,
    },
  };
}
