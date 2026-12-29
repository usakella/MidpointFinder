import type { Trip } from "./travel.ts";

/**
 * The fairness rule from SPEC.md:
 *  1. Find the spot where the longest trip is as short as possible.
 *  2. Among spots within 5 minutes (or half a mile) of that, pick the smallest
 *     gap between the longest and shortest trips.
 *  3. If still tied, pick the lowest total distance.
 *
 * It knows nothing about neighborhoods or screens, so it can be tested alone
 * and moved to a server unchanged.
 */

export type Metric = "time" | "distance";
export type DecidedBy = "longest" | "gap" | "total-distance";

export const CLOSE_ENOUGH: Record<Metric, number> = { time: 5, distance: 0.5 };

export type Option<Spot> = { spot: Spot; trips: Trip[] };
export type Scored<Spot> = Option<Spot> & { longest: number; gap: number; totalMiles: number };
export type Winner<Spot> = Scored<Spot> & { decidedBy: DecidedBy };

/** Decimal miles don't add up exactly in computers, so ignore tiny differences. */
const TINY = 1e-9;

export function score<Spot>(option: Option<Spot>, metric: Metric): Scored<Spot> {
  const lengths = option.trips.map((t) => (metric === "time" ? t.minutes : t.miles));
  const longest = Math.max(...lengths);
  return {
    ...option,
    longest,
    gap: longest - Math.min(...lengths),
    totalMiles: option.trips.reduce((sum, t) => sum + t.miles, 0),
  };
}

/** If two spots tie on everything, the one listed first wins. */
export function pickFairest<Spot>(options: Option<Spot>[], metric: Metric): Winner<Spot> {
  if (options.length === 0) throw new Error("There are no meeting spots to compare.");
  if (options.some((o) => o.trips.length < 2)) throw new Error("At least two people are needed.");

  const scored = options.map((o) => score(o, metric));

  const best = Math.min(...scored.map((s) => s.longest));
  const closeEnough = scored.filter((s) => s.longest <= best + CLOSE_ENOUGH[metric] + TINY);
  if (closeEnough.length === 1) return { ...closeEnough[0], decidedBy: "longest" };

  const smallestGap = Math.min(...closeEnough.map((s) => s.gap));
  const mostEven = closeEnough.filter((s) => s.gap <= smallestGap + TINY);
  if (mostEven.length === 1) return { ...mostEven[0], decidedBy: "gap" };

  const winner = mostEven.reduce((a, b) => (b.totalMiles < a.totalMiles - TINY ? b : a));
  return { ...winner, decidedBy: "total-distance" };
}
