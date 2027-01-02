import cases from "../evals/travel-times.json" with { type: "json" };
import type { Traveler } from "./midpoint.ts";
import type { NeighborhoodId } from "./neighborhoods.ts";
import type { Mode } from "./travel.ts";

type KnownTrip = { from: NeighborhoodId; to: NeighborhoodId; mode: Mode };

/** Trips someone who lives in Kips Bay knows well, with the minutes they expect. */
export const TRIAL_TRIPS = cases as (KnownTrip & { expected: [number, number] })[];

/** A single number like "10 min" gets this much room on each side. A range is used as given. */
export const SINGLE_NUMBER_ROOM = 3;

export function expectedRange([low, high]: [number, number]): [number, number] {
  return low === high ? [low - SINGLE_NUMBER_ROOM, high + SINGLE_NUMBER_ROOM] : [low, high];
}

/** 0 when it fits. Otherwise how many minutes too long (plus) or too short (minus). */
export function missBy(minutes: number, expected: [number, number]): number {
  const [low, high] = expectedRange(expected);
  return minutes > high ? minutes - high : minutes < low ? minutes - low : 0;
}

/** Trips that show whether Google really uses PATH, and keeps buses out of "Subway". */
export const ROUTE_CHECKS: KnownTrip[] = [
  { from: "jersey-city", to: "midtown", mode: "subway" },
  { from: "journal-square", to: "soho", mode: "subway" },
  { from: "bushwick", to: "union-square", mode: "subway" },
  { from: "flushing", to: "midtown", mode: "subway" },
  { from: "red-hook", to: "downtown-brooklyn", mode: "subway" },
  { from: "red-hook", to: "downtown-brooklyn", mode: "subway-bus" },
  { from: "st-george", to: "fidi", mode: "subway" },
  { from: "st-george", to: "bay-ridge", mode: "subway-bus" },
  { from: "far-rockaway", to: "jamaica", mode: "subway-bus" },
  { from: "fordham", to: "harlem", mode: "subway" },
];

/** Close groups not yet checked with Google. The first five were run on 2027-01-01 and are in evals/close-groups.json. */
export const CLOSE_CHECKS: Traveler[][] = [
  [{ from: "soho", mode: "subway" }, { from: "lower-east-side", mode: "subway" }],
  [{ from: "astoria", mode: "subway" }, { from: "long-island-city", mode: "subway" }],
  [{ from: "park-slope", mode: "subway" }, { from: "downtown-brooklyn", mode: "subway" }],
  [{ from: "bushwick", mode: "subway" }, { from: "bed-stuy", mode: "subway" }],
  [{ from: "chelsea", mode: "subway" }, { from: "hells-kitchen", mode: "subway" }],
  [{ from: "kips-bay", mode: "subway" }, { from: "east-village", mode: "subway" }, { from: "chelsea", mode: "subway" }],
];

/**
 * Groups to compare our shortlist with checking every spot. These are new on purpose:
 * the first five, run on 2026-12-31, led us to fix the car estimate, so they can't test that fix.
 */
export const GROUP_CHECKS: Traveler[][] = [
  [{ from: "bayside", mode: "car" }, { from: "park-slope", mode: "subway" }],
  [{ from: "riverdale", mode: "car" }, { from: "bushwick", mode: "subway" }, { from: "jersey-city", mode: "subway" }],
  [{ from: "sheepshead-bay", mode: "car" }, { from: "astoria", mode: "subway" }, { from: "upper-west-side", mode: "subway" }],
  [{ from: "journal-square", mode: "car" }, { from: "jackson-heights", mode: "subway" }],
  [{ from: "jamaica", mode: "subway-bus" }, { from: "bed-stuy", mode: "subway" }, { from: "washington-heights", mode: "subway" }],
];
