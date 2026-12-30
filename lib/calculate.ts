import { LIMIT_MESSAGE, LOOKUPS_PER_PERSON, reserve } from "./allowance.ts";
import { fetchAllTrips } from "./google.ts";
import { explain, findMidpoint, type Traveler } from "./midpoint.ts";
import { NEIGHBORHOODS, type NeighborhoodId } from "./neighborhoods.ts";
import type { GoogleAccess } from "./server-config.ts";
import type { Mode, Trip } from "./travel.ts";

export type Calculation = {
  spot: NeighborhoodId;
  reason: string;
  trips: Trip[];
  source: "sample" | "google";
};
export type Answer = { ok: true; result: Calculation } | { ok: false; status: number; message: string };

const MODES: Mode[] = ["subway", "car", "walk"];
/** Google plans subway trips up to 100 days ahead. */
export const MAX_DAYS_AHEAD = 90;

export const UNAVAILABLE_MESSAGE =
  "We couldn't get travel times just now. Please try again in a few minutes.";

export type Question = { people: Traveler[]; meetAt: Date };

/** Checks what the browser sent. Null if anything is wrong. */
export function readQuestion(body: unknown, now = new Date()): Question | null {
  const { people, meetAt } = (body ?? {}) as { people?: unknown; meetAt?: unknown };
  if (!Array.isArray(people) || people.length < 2 || people.length > 7) return null;
  const valid = people.every(
    (p) => p && NEIGHBORHOODS.some((n) => n.id === p.from) && MODES.includes(p.mode),
  );
  const when = new Date(typeof meetAt === "string" ? meetAt : NaN);
  const tooFar = now.getTime() + MAX_DAYS_AHEAD * 86_400_000;
  if (!valid || !(when.getTime() <= tooFar)) return null;
  return { people: people.map(({ from, mode }) => ({ from, mode })), meetAt: when };
}

export async function calculate(
  { people, meetAt }: Question,
  live: boolean,
  google: GoogleAccess | null,
): Promise<Answer> {
  if (!live) return answer(people, "sample");
  if (!google) return { ok: false, status: 503, message: UNAVAILABLE_MESSAGE };

  try {
    if (!(await reserve(people.length * LOOKUPS_PER_PERSON, google.command))) {
      return { ok: false, status: 429, message: LIMIT_MESSAGE };
    }
    const table = await Promise.all(people.map((p) => fetchAllTrips(p.from, p.mode, meetAt, google.apiKey)));
    return answer(people, "google", table);
  } catch (error) {
    console.error("Midpoint failed:", error instanceof Error ? error.message : "unknown error");
    return { ok: false, status: 503, message: UNAVAILABLE_MESSAGE };
  }
}

function answer(people: Traveler[], source: Calculation["source"], table?: (Trip | null)[][]): Answer {
  const winner = findMidpoint(people, table);
  return { ok: true, result: { spot: winner.spot, reason: explain(winner), trips: winner.trips, source } };
}
