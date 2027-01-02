import { createHash } from "node:crypto";
import type { Command } from "./allowance.ts";
import type { Member } from "./event-types.ts";
import { EventError } from "./events.ts";
import { database, isPublicSite } from "./server-config.ts";
import { count, type Stat } from "./stats.ts";
import { toNewYork } from "./new-york-time.ts";

/** Shared plumbing for the server routes. */

export type Context = { db: Command; member: Member | null; tally: (stat: Stat) => Promise<void> };

/** Stops one visitor from using up the month. Generous enough for a busy shared Wi-Fi. */
const DAILY_LIMITS = { create: 40, join: 200, find: 25, ideas: 25, times: 100 };

export async function limitVisitor(db: Command, request: Request, action: keyof typeof DAILY_LIMITS) {
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const day = toNewYork(new Date()).slice(0, 10);
  // Store a scrambled version of the address, and only for a day.
  const visitor = createHash("sha256").update(`${day} ${address}`).digest("hex").slice(0, 24);
  const key = `visitor:${action}:${visitor}`;
  const used = Number(await db("INCRBY", key, 1));
  if (used === 1) await db("EXPIRE", key, 86_400);
  if (used > DAILY_LIMITS[action]) throw new EventError(429, "That's a lot for one day. Please try again tomorrow.");
}

function readMember(request: Request): Member | null {
  const [id, token] = (request.headers.get("x-member") ?? "").split(".");
  return id && token ? { id, token } : null;
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") throw new EventError(400, "Something went wrong with that. Please try again.");
  return body as Record<string, unknown>;
}

/** Runs a route, counts failures, and turns every problem into a message people can read. */
export async function handle(request: Request, run: (context: Context) => Promise<unknown>): Promise<Response> {
  const db = database();
  const tally = async (stat: Stat) => {
    if (db) await count(db, stat, isPublicSite());
  };
  try {
    if (!db) throw new Error("The database isn't set up.");
    return Response.json(await run({ db, member: readMember(request), tally }), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof EventError) {
      if (error.stat) await tally(error.stat);
      return Response.json({ message: error.message }, { status: error.status });
    }
    console.error("Request failed:", error instanceof Error ? error.message : "unknown error");
    await tally("failed: other");
    return Response.json({ message: "Something went wrong on our side. Please try again in a minute." }, { status: 500 });
  }
}
