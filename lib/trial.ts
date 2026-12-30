import cases from "../evals/travel-times.json" with { type: "json" };
import type { NeighborhoodId } from "./neighborhoods.ts";
import type { Mode } from "./travel.ts";

/** Trips someone who lives in Kips Bay knows well, with the minutes they expect. */
export const TRIAL_TRIPS = cases as {
  from: NeighborhoodId;
  to: NeighborhoodId;
  mode: Mode;
  expected: [number, number];
}[];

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
