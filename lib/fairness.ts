import type { Trip } from "./travel.ts";

/**
 * The fairness rule from SPEC.md:
 *  1. Start with the fastest spot: the one whose longest trip is shortest.
 *     If tied, the lowest total travel time.
 *  2. If its gap between the longest and shortest trips is under 15 minutes,
 *     it is fair enough. Stop there.
 *  3. Otherwise, pick the most even spot that adds no more than 4 minutes to the
 *     longest trip. If tied, the lowest total travel time.
 *  4. In groups of 5 or more, skip any spot that would slow most people down.
 *
 * Only minutes count. Miles are shown to people but never affect the choice.
 * The numbers come from people's own choices, saved in evals/rule-cases.json.
 *
 * It knows nothing about neighborhoods or screens, so it can be tested alone.
 */

export type Settings = {
  /** A gap under this many minutes is fine as it is. */
  fineGap: number;
  /** The most minutes we'd add to the longest trip to make things more even. */
  allowance: number;
  /** The group size at which most people's trips come first. */
  majorityFrom: number;
};
export const SETTINGS: Settings = { fineGap: 15, allowance: 4, majorityFrom: 5 };

/**
 * fastest: the fastest spot was already fair enough.
 * more-even: we moved from the fastest spot to a more even one.
 * nothing-better: the fastest spot is uneven, but no other spot was worth it.
 */
export type DecidedBy = "fastest" | "more-even" | "nothing-better";

export type Option<Spot> = { spot: Spot; trips: Trip[] };
export type Scored<Spot> = Option<Spot> & { longest: number; gap: number; totalMinutes: number };
export type Winner<Spot> = Scored<Spot> & { decidedBy: DecidedBy; fastestSpot: Spot };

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

/** The lowest by the first measure, then by total time. If all equal, the one listed first. */
function lowest<Spot>(spots: Scored<Spot>[], measure: "longest" | "gap"): Scored<Spot> {
  return spots.reduce((a, b) =>
    b[measure] < a[measure] || (b[measure] === a[measure] && b.totalMinutes < a.totalMinutes) ? b : a,
  );
}

export function pickFairest<Spot>(options: Option<Spot>[], settings = SETTINGS): Winner<Spot> {
  if (options.length === 0) throw new Error("There are no meeting spots to compare.");
  if (options.some((o) => o.trips.length < 2)) throw new Error("At least two people are needed.");

  const scored = options.map(score);
  const fastest = lowest(scored, "longest");
  const fastestSpot = fastest.spot;
  if (fastest.gap < settings.fineGap) return { ...fastest, decidedBy: "fastest", fastestSpot };

  const worthIt = scored.filter((s) => {
    if (s === fastest) return true;
    if (s.longest > fastest.longest + settings.allowance) return false;
    const slowedDown = s.trips.filter((t, i) => t.minutes > fastest.trips[i].minutes).length;
    return s.trips.length < settings.majorityFrom || slowedDown <= s.trips.length / 2;
  });
  const winner = lowest(worthIt, "gap");
  return { ...winner, decidedBy: winner === fastest ? "nothing-better" : "more-even", fastestSpot };
}
