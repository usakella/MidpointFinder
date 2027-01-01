"use server";

import { LIMIT_MESSAGE, reserve } from "@/lib/allowance";
import { MAX_DAYS_AHEAD } from "@/lib/calculate";
import { fetchAllTrips, fetchRoute, lookupsFor, type Route } from "@/lib/google";
import { findMidpoint, shortlist } from "@/lib/midpoint";
import { MEETING_SPOTS, getNeighborhood } from "@/lib/neighborhoods";
import { database, googleKey } from "@/lib/server-config";
import { GROUP_CHECKS, ROUTE_CHECKS } from "@/lib/trial";

type Checked<T> = { ok: true; rows: T[] } | { ok: false; message: string };
export type GroupRow = { short: string; full: string; extraMinutes: number } | null;

/** Runs a check only on test links, with a valid time, and only after the lookups are counted. */
async function check<T>(meetAt: string, lookups: number, run: (when: Date, apiKey: string) => Promise<T[]>): Promise<Checked<T>> {
  if (process.env.VERCEL_ENV === "production") return { ok: false, message: "These checks are off on the public site." };
  const when = new Date(meetAt);
  if (!(when.getTime() <= Date.now() + MAX_DAYS_AHEAD * 86_400_000)) {
    return { ok: false, message: `Pick a time within the next ${MAX_DAYS_AHEAD} days.` };
  }
  const [db, apiKey] = [database(), googleKey()];
  if (!db || !apiKey) return { ok: false, message: "The Google key or the counter database isn't set up in Vercel yet." };
  try {
    if (!(await reserve(lookups, db))) return { ok: false, message: LIMIT_MESSAGE };
    return { ok: true, rows: await run(when, apiKey) };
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
  const all = MEETING_SPOTS.map((s) => s.id);
  const lookups = GROUP_CHECKS.flat().reduce((sum, p) => sum + lookupsFor(p.from, all), 0);
  return check(meetAt, lookups, (when, apiKey) =>
    Promise.all(
      GROUP_CHECKS.map(async (people) => {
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
