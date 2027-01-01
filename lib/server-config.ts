import type { Command } from "./allowance.ts";
import { memoryDb } from "./memory-db.ts";

/** Server only. Keys come from Vercel's settings and never reach the browser. */

const shared = globalThis as { devDatabase?: Command };

/** Null if the database isn't set up. */
export function database(): Command | null {
  const env = process.env;
  // The database add-on may use either pair of names.
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return env.NODE_ENV === "development" ? (shared.devDatabase ??= memoryDb()) : null;
  }
  return async (...parts) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(parts.map(String)),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const body = (await response.json()) as { result?: unknown; error?: string };
    if (!response.ok || body.error || body.result === undefined) throw new Error("The database is unavailable.");
    return body.result;
  };
}

export const googleKey = () => process.env.GOOGLE_MAPS_API_KEY || null;

/** The app uses Google only when this is switched on. Otherwise it uses sample times. */
export const isLive = () => process.env.LIVE_TRAVEL_TIMES === "on";

/** Null hides group ideas, and people get the plain Google Maps buttons instead. */
export function ideaKeys(): { claude: string; google: string; model?: string } | null {
  const { ANTHROPIC_API_KEY: claude, GOOGLE_MAPS_API_KEY: google, AI_MODEL: model } = process.env;
  return claude && google ? { claude, google, model } : null;
}

/** Test links and the public site are counted separately. */
export const isPublicSite = () => process.env.VERCEL_ENV === "production";
