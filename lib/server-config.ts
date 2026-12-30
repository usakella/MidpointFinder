import type { Command } from "./allowance.ts";

/** Server only. Keys come from Vercel's settings and never reach the browser. */

export type GoogleAccess = { apiKey: string; command: Command };

/** Null until both the Google key and the counter database are set up. */
export function googleAccess(): GoogleAccess | null {
  const env = process.env;
  const apiKey = env.GOOGLE_MAPS_API_KEY;
  // The database add-on may use either pair of names.
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (!apiKey || !url || !token) return null;

  const command: Command = async (...parts) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(parts.map(String)),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const body = (await response.json()) as { result?: unknown; error?: string };
    if (!response.ok || body.error || body.result === undefined) throw new Error("The lookup counter is unavailable.");
    return body.result;
  };
  return { apiKey, command };
}

/** The app itself uses Google only when this is switched on, after the trial. */
export function isLive(): boolean {
  return process.env.LIVE_TRAVEL_TIMES === "on";
}
