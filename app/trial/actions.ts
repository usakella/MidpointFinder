"use server";

import { LIMIT_MESSAGE, reserve, type Command } from "@/lib/allowance";
import { MAX_DAYS_AHEAD, calculate } from "@/lib/calculate";
import { fetchAllTrips, fetchRoute, lookupsFor, type Route } from "@/lib/google";
import { candidates, findMidpoint, shortlist } from "@/lib/midpoint";
import { getNeighborhood } from "@/lib/neighborhoods";
import type { Trip } from "@/lib/travel";
import { database, googleKey } from "@/lib/server-config";
import { CLOSE_CHECKS, GROUP_CHECKS, ROUTE_CHECKS } from "@/lib/trial";

type Checked<T> = { ok: true; rows: T[] } | { ok: false; message: string };
export type CloseRow = { spot: string; trips: Trip[]; reason: string };
export type GroupRow = { short: string; full: string; extraMinutes: number } | null;

/** Runs a check only on test links, with a valid time, and only after the lookups are counted. Null means `run` counts its own. */
async function check<T>(meetAt: string, lookups: number | null, run: (when: Date, apiKey: string, db: Command) => Promise<T[]>): Promise<Checked<T>> {
  if (process.env.VERCEL_ENV === "production") return { ok: false, message: "These checks are off on the public site." };
  const when = new Date(meetAt);
  if (!(when.getTime() <= Date.now() + MAX_DAYS_AHEAD * 86_400_000)) {
    return { ok: false, message: `Pick a time within the next ${MAX_DAYS_AHEAD} days.` };
  }
  const [db, apiKey] = [database(), googleKey()];
  if (!db || !apiKey) return { ok: false, message: "The Google key or the counter database isn't set up in Vercel yet." };
  try {
    if (lookups !== null && !(await reserve(lookups, db))) return { ok: false, message: LIMIT_MESSAGE };
    return { ok: true, rows: await run(when, apiKey, db) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Something went wrong." };
  }
}

export async function checkRoutes(meetAt: string): Promise<Checked<Route | null>> {
  return check(meetAt, ROUTE_CHECKS.length, (when, apiKey) =>
    Promise.all(ROUTE_CHECKS.map((t) => fetchRoute(t.from, t.to, t.mode, when, apiKey))),
  );
}

export async function checkShortlist(meetAt: string): Promise<Checked<GroupRow>> {
  const lookups = GROUP_CHECKS.flatMap((people) => people.map((p) => lookupsFor(p.from, candidates(people)))).reduce((a, b) => a + b, 0);
  return check(meetAt, lookups, (when, apiKey) =>
    Promise.all(
      GROUP_CHECKS.map(async (people) => {
        const all = candidates(people);
        const table = await Promise.all(people.map((p) => fetchAllTrips(p.from, p.from, p.mode, when, apiKey, all)));
        const short = shortlist(people);
        const full = findMidpoint(people, all, table);
        const fromShort = findMidpoint(people, short, table.map((row) => short.map((spot) => row[all.indexOf(spot)])));
        return full && fromShort && {
          short: getNeighborhood(fromShort.spot).name,
          full: getNeighborhood(full.spot).name,
          extraMinutes: fromShort.longest - full.longest,
        };
      }),
    ),
  );
}

/** The same calculation the app does, for friends who start close together. */
export async function checkClose(meetAt: string): Promise<Checked<CloseRow>> {
  return check(meetAt, null, (when, apiKey, db) =>
    Promise.all(
      CLOSE_CHECKS.map(async (people) => {
        const answer = await calculate(people, when, { apiKey, db });
        if (!answer.ok) throw new Error(answer.problem === "limit" ? LIMIT_MESSAGE : "Google Maps or the counter didn't answer. Please try again.");
        const { spot, trips, reasonWithTimes } = answer.result;
        return { spot: getNeighborhood(spot).name, trips, reason: reasonWithTimes };
      }),
    ),
  );
}
