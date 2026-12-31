import type { Command } from "./allowance.ts";
import { toNewYork } from "./new-york-time.ts";

/**
 * Daily counts, so we can see how the app is doing. Only totals: no names,
 * no locations and no event links. Read them with `npm run stats`.
 */
export type Stat =
  | "links created"
  | "people joined"
  | "midpoints found"
  | "phone locations shared"
  | "felt fair"
  | "felt unfair"
  | "monthly limit reached"
  | "failed: Google"
  | "failed: counter"
  | "failed: other";

/** One list per month, like stats:2027-01, holding "05 links created" and so on. */
export function statsKey(now: Date, publicSite: boolean): string {
  return `${publicSite ? "stats" : "stats-test"}:${toNewYork(now).slice(0, 7)}`;
}

/** One fairness answer. Kept anonymous: nothing here says who, or where anyone started. */
export type FeedbackEntry = {
  fair: boolean;
  midpoint: string;
  people: number;
  subway: number;
  car: number;
  walking: number;
  /** Which step of the fairness rule decided it. */
  won: string;
  /** Where they would rather have met, if they said no and told us. */
  better?: string;
};

/** One list per month, like feedback:2027-01. Each entry starts with the day. */
export function feedbackKey(now: Date, publicSite: boolean): string {
  return `${publicSite ? "feedback" : "feedback-test"}:${toNewYork(now).slice(0, 7)}`;
}

/** Never lets a counting problem break the app. */
export async function count(db: Command, stat: Stat, publicSite: boolean, now = new Date()): Promise<void> {
  try {
    await db("HINCRBY", statsKey(now, publicSite), `${toNewYork(now).slice(8, 10)} ${stat}`, 1);
  } catch {
    console.error("Couldn't count:", stat);
  }
}
