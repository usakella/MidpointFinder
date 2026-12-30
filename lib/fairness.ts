import type { Trip } from "./travel.ts";

/**
 * The fairness rule from SPEC.md:
 *  1. Find the spot where the longest trip is as short as possible.
 *  2. Among spots within 5 minutes of that, pick the smallest gap between the
 *     longest and shortest trips.
 *  3. If still tied, pick the lowest total travel time.
 *
 * Only minutes count. Miles are shown to people but never affect the choice.
 *
 * It knows nothing about neighborhoods or screens, so it can be tested alone
 * and moved to a server unchanged.
 */

export type DecidedBy = "longest" | "gap" | "total-time";

export const CLOSE_ENOUGH_MINUTES = 5;

export type Option<Spot> = { spot: Spot; trips: Trip[] };
export type Scored<Spot> = Option<Spot> & { longest: number; gap: number; totalMinutes: number };
export type Winner<Spot> = Scored<Spot> & { decidedBy: DecidedBy };

export function score<Spot>(option: Option<Spot>): Scored<Spot> {
  const lengths = option.trips.map((t) => t.minutes);
  const longest = Math.max(...lengths);
  return {
    ...option,
    longest,
    gap: longest - Math.min(...lengths),
    totalMinutes: lengths.reduce((sum, minutes) => sum + minutes, 0),
  };
}

/** If two spots tie on everything, the one listed first wins. */
export function pickFairest<Spot>(options: Option<Spot>[], allowance = CLOSE_ENOUGH_MINUTES): Winner<Spot> {
  if (options.length === 0) throw new Error("There are no meeting spots to compare.");
  if (options.some((o) => o.trips.length < 2)) throw new Error("At least two people are needed.");

  const scored = options.map((o) => score(o));

  const best = Math.min(...scored.map((s) => s.longest));
  const closeEnough = scored.filter((s) => s.longest <= best + allowance);
  if (closeEnough.length === 1) return { ...closeEnough[0], decidedBy: "longest" };

  const smallestGap = Math.min(...closeEnough.map((s) => s.gap));
  const mostEven = closeEnough.filter((s) => s.gap === smallestGap);
  if (mostEven.length === 1) return { ...mostEven[0], decidedBy: "gap" };

  const winner = mostEven.reduce((a, b) => (b.totalMinutes < a.totalMinutes ? b : a));
  return { ...winner, decidedBy: "total-time" };
}
