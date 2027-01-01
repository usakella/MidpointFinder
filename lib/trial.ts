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

/** Groups spread across the city, to see if checking 12 spots finds the same winner as checking all of them. */
export const GROUP_CHECKS: Traveler[][] = [
  [{ from: "bushwick", mode: "subway" }, { from: "flushing", mode: "subway" }],
  [{ from: "jersey-city", mode: "subway" }, { from: "astoria", mode: "subway" }],
  [{ from: "bay-ridge", mode: "subway" }, { from: "fordham", mode: "subway" }, { from: "midtown", mode: "subway" }],
  [{ from: "forest-hills", mode: "car" }, { from: "harlem", mode: "subway" }, { from: "hoboken", mode: "subway-bus" }],
  [{ from: "canarsie", mode: "subway" }, { from: "riverdale", mode: "subway-bus" }],
];
