import { SPOTS_CHECKED } from "./midpoint.ts";

/**
 * The monthly spending stop. Every Google lookup is counted here BEFORE it is
 * made. When the month's free allowance is used up, or the counter can't be
 * reached, the answer is no and Google is never called.
 */

/** What one person usually uses: one lookup per spot. Close groups use a few more, to check walking. */
export const LOOKUPS_PER_PERSON = SPOTS_CHECKED;
/**
 * Google's smallest free allowance we use is 5,000 lookups (cars in traffic).
 * This number is fixed on purpose: checking more spots means fewer people, never a bill.
 */
export const MONTHLY_LOOKUPS = 4950;

/** Showing times to the rest of a group stops this far short of the limit, so what's left can find new midpoints. */
export const KEPT_FOR_MIDPOINTS = 500;

export const LIMIT_MESSAGE =
  "We've reached this month's limit for calculating midpoints. Please try again next month.";

/** Runs one database command and returns its result. */
export type Command = (...parts: (string | number)[]) => Promise<unknown>;

/** Google's allowance resets at midnight Pacific time on the 1st, so we count the same way. */
export function monthKey(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `google-lookups:${get("year")}-${get("month")}`;
}

function asCount(value: unknown): number {
  const count = Number(value);
  if (value === null || value === "" || !Number.isInteger(count)) throw new Error("The lookup counter gave a bad answer.");
  return count;
}

/** Takes the lookups if they all fit in what's left this month. Takes none if they don't. */
export async function reserve(
  lookups: number,
  command: Command,
  now = new Date(),
  counter = { name: "google-lookups", limit: MONTHLY_LOOKUPS },
): Promise<boolean> {
  if (!Number.isInteger(lookups) || lookups <= 0) throw new Error("Lookups must be a positive whole number.");
  const key = monthKey(now).replace("google-lookups", counter.name);
  // The database adds and answers in one step, so two groups can't take the same lookups.
  const total = asCount(await command("INCRBY", key, lookups));
  if (total <= counter.limit) {
    return true;
  }
  await command("DECRBY", key, lookups);
  return false;
}

export async function lookupsLeft(command: Command, now = new Date()): Promise<number> {
  const used = await command("GET", monthKey(now));
  return Math.max(0, MONTHLY_LOOKUPS - (used === null ? 0 : asCount(used)));
}
