"use server";

import { LIMIT_MESSAGE, reserve } from "@/lib/allowance";
import { MAX_DAYS_AHEAD } from "@/lib/calculate";
import { fetchTrips } from "@/lib/google";
import { database, googleKey } from "@/lib/server-config";
import { TRIAL_TRIPS } from "@/lib/trial";
import type { Trip } from "@/lib/travel";

export type TrialResult = { ok: true; trips: (Trip | null)[] } | { ok: false; message: string };

export async function runTrial(meetAt: string): Promise<TrialResult> {
  if (process.env.VERCEL_ENV === "production") return { ok: false, message: "The trial is off on the public site." };
  const when = new Date(meetAt);
  if (!(when.getTime() <= Date.now() + MAX_DAYS_AHEAD * 86_400_000)) {
    return { ok: false, message: `Pick a time within the next ${MAX_DAYS_AHEAD} days.` };
  }
  const [db, apiKey] = [database(), googleKey()];
  if (!db || !apiKey) return { ok: false, message: "The Google key or the counter database isn't set up in Vercel yet." };
  try {
    if (!(await reserve(TRIAL_TRIPS.length, db))) return { ok: false, message: LIMIT_MESSAGE };
    const trips = await Promise.all(
      TRIAL_TRIPS.map(async (t) => (await fetchTrips(t.from, t.mode, when, apiKey, [t.to]))[0]),
    );
    return { ok: true, trips };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Something went wrong." };
  }
}
