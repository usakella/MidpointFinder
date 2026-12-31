import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { LIMIT_MESSAGE, type Command } from "./allowance.ts";
import { MAX_DAYS_AHEAD, calculate, type Person } from "./calculate.ts";
import type { EventView, Member, Times } from "./event-types.ts";
import type { DecidedBy } from "./fairness.ts";
import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "./neighborhoods.ts";
import { fromNewYork, toNewYork } from "./new-york-time.ts";
import { blurPoint, nearestNeighborhood, type Point } from "./start.ts";
import { feedbackKey, type FeedbackEntry, type Stat } from "./stats.ts";
import type { Mode } from "./travel.ts";

/**
 * Shared events. Each one is a single record in the database, `event:<code>`.
 * Phone locations are kept apart from it, in `location:<code>:<person>`, so the
 * database can delete them on its own schedule even if our code never runs again.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** From SPEC.md: how long a phone location may be kept. */
export const LOCATION_LIMIT = 24 * HOUR;
export const LOCATION_LIMIT_WHEN_FULL = 2 * HOUR;
/** The whole event is deleted this long after the meeting time. */
export const EVENT_KEPT_AFTER_MEETING = 24 * HOUR;

const MODES: Mode[] = ["subway", "car", "walk"];
const ORGANIZER = "organizer";

/** A problem worth showing to the person, in words they can use. */
export class EventError extends Error {
  status: number;
  stat?: Stat;
  constructor(status: number, message: string, stat?: Stat) {
    super(message);
    this.status = status;
    this.stat = stat;
  }
}

type StoredPerson = { name: string; neighborhood: NeighborhoodId; mode: Mode; joinedAt: number; sharedAt?: number };
type Stored = {
  code: string;
  organizer: string;
  size: number;
  meetAt: string;
  createdAt: number;
  fullAt: number | null;
  people: (StoredPerson & { id: string })[];
  tokens: Record<string, string>;
  /** Where each person's fairness answer is saved, by person. */
  answered: Map<string, string>;
  /** Events from before 2026-12-31 may not have decidedBy. */
  result: (NonNullable<EventView["result"]> & { decidedBy?: DecidedBy }) | null;
};

const eventKey = (code: string) => `event:${code}`;
const locationKey = (code: string, id: string) => `location:${code}:${id}`;
const lockKey = (code: string) => `finding:${code}`;
const newSecret = (bytes: number) => randomBytes(bytes).toString("base64url");
const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");
const seconds = (ms: number) => Math.floor(ms / 1000);

// ---------- Checking what the browser sent ----------

function readName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 30) throw new EventError(400, "Enter a name of up to 30 characters.");
  return name;
}

type JoinInput = { name: string; mode: Mode; neighborhood: NeighborhoodId; point?: Point };

function readJoin(body: Record<string, unknown>): JoinInput {
  const name = readName(body.name);
  if (!MODES.includes(body.mode as Mode)) throw new EventError(400, "Choose how you're getting there.");
  const mode = body.mode as Mode;

  if (body.point) {
    const { lat, lng } = body.point as Point;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new EventError(400, "We couldn't read that location.");
    const point = blurPoint({ lat, lng });
    const neighborhood = nearestNeighborhood(point);
    if (!neighborhood) {
      throw new EventError(400, "You look too far from New York City for this version. Pick a neighborhood instead.");
    }
    return { name, mode, neighborhood, point };
  }
  const neighborhood = NEIGHBORHOODS.find((n) => n.id === body.neighborhood)?.id;
  if (!neighborhood) throw new EventError(400, "Choose where you're starting from.");
  return { name, mode, neighborhood };
}

// ---------- Reading ----------

async function load(db: Command, code: string): Promise<Stored> {
  const flat = /^[\w-]{12}$/.test(code) ? ((await db("HGETALL", eventKey(code))) as string[]) : [];
  const fields = new Map<string, string>();
  for (let i = 0; i < flat.length; i += 2) fields.set(flat[i], flat[i + 1]);
  const about = fields.get("about");
  if (!about) throw new EventError(404, "This event isn't here. Events are deleted a day after the meeting time.");

  const people: Stored["people"] = [];
  const tokens: Stored["tokens"] = {};
  const answered: Stored["answered"] = new Map();
  for (const [field, value] of fields) {
    const [kind, id] = field.split(":");
    if (kind === "person") people.push({ id, ...(JSON.parse(value) as StoredPerson) });
    if (kind === "token") tokens[id] = value;
    if (kind === "answered") answered.set(id, value);
  }
  people.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  return {
    code,
    ...(JSON.parse(about) as Pick<Stored, "organizer" | "size" | "meetAt" | "createdAt">),
    fullAt: fields.has("fullAt") ? Number(fields.get("fullAt")) : null,
    people,
    tokens,
    answered,
    result: fields.has("result") ? JSON.parse(fields.get("result")!) : null,
  };
}

/** The id of the person asking, if their token is right. */
function identify(event: Stored, member: Member | null): string | null {
  const expected = member && Object.hasOwn(event.tokens, member.id) ? event.tokens[member.id] : null;
  if (!member || !expected) return null;
  const matches = timingSafeEqual(Buffer.from(expected), Buffer.from(fingerprint(member.token)));
  return matches ? member.id : null;
}

/** When a phone location gets deleted. The first of the two limits wins. */
function locationDeletedAt(sharedAt: number, fullAt: number | null): number {
  const overall = sharedAt + LOCATION_LIMIT;
  return fullAt === null ? overall : Math.min(overall, Math.max(sharedAt, fullAt) + LOCATION_LIMIT_WHEN_FULL);
}

function canFind(event: Stored, id: string | null): boolean {
  if (!id || event.result || event.people.length < 2) return false;
  const joined = event.people.some((p) => p.id === id);
  if (event.people.length >= event.size) return joined || id === ORGANIZER;
  return id === ORGANIZER && joined;
}

function toView(event: Stored, id: string | null, now: number): EventView {
  return {
    code: event.code,
    organizer: event.organizer,
    size: event.size,
    meetAt: event.meetAt,
    people: event.people.map((p) => ({
      id: p.id,
      name: p.name,
      neighborhood: p.neighborhood,
      mode: p.mode,
      start: !p.sharedAt ? "picked" : now < locationDeletedAt(p.sharedAt, event.fullAt) ? "phone" : "expired",
    })),
    result: event.result && {
      spot: event.result.spot,
      reason: event.result.reason,
      foundBy: event.result.foundBy,
      counted: event.result.counted,
    },
    you: id && {
      id,
      organizer: id === ORGANIZER,
      joined: event.people.some((p) => p.id === id),
      canFind: canFind(event, id),
      answered: event.answered.has(id),
    },
  } as EventView;
}

export async function viewEvent(db: Command, code: string, member: Member | null, now = Date.now()) {
  const event = await load(db, code);
  return toView(event, identify(event, member), now);
}

// ---------- Changing ----------

function eventDeletedAt(meetAt: string, createdAt: number): number {
  return Math.max(fromNewYork(meetAt).getTime(), createdAt) + EVENT_KEPT_AFTER_MEETING;
}

export async function createEvent(db: Command, body: Record<string, unknown>, now = Date.now()) {
  const organizer = readName(body.name);
  const size = Number(body.size);
  if (!Number.isInteger(size) || size < 2 || size > 7) throw new EventError(400, "Choose a group of 2 to 7 people.");
  const meetAt = typeof body.meetAt === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(body.meetAt) ? body.meetAt : "";
  const when = meetAt ? fromNewYork(meetAt).getTime() : NaN;
  if (!(when >= now - HOUR && when <= now + MAX_DAYS_AHEAD * 24 * HOUR)) {
    throw new EventError(400, `Choose a meeting time in the next ${MAX_DAYS_AHEAD} days.`);
  }

  const code = newSecret(9);
  const token = newSecret(24);
  await db(
    "HSET", eventKey(code),
    "about", JSON.stringify({ organizer, size, meetAt, createdAt: now }),
    `token:${ORGANIZER}`, fingerprint(token),
  );
  await db("EXPIREAT", eventKey(code), seconds(eventDeletedAt(meetAt, now)));
  return { code, member: { id: ORGANIZER, token } satisfies Member };
}

async function refuseIfLocked(db: Command, event: Stored) {
  if (event.result) throw new EventError(409, "The midpoint has been found, so this group can't change.");
  if (await db("EXISTS", lockKey(event.code))) {
    throw new EventError(409, "The midpoint is being found right now. Give it a few seconds.");
  }
}

/** Adds a person, or changes the trip of someone who already joined. */
export async function joinEvent(
  db: Command,
  code: string,
  member: Member | null,
  body: Record<string, unknown>,
  now = Date.now(),
): Promise<{ member: Member | null; isNew: boolean; sharedLocation: boolean }> {
  const event = await load(db, code);
  await refuseIfLocked(db, event);
  const me = identify(event, member);
  const forSomeoneElse = body.forSomeoneElse === true;
  if (forSomeoneElse && me !== ORGANIZER) throw new EventError(403, "Only the organizer can add someone else.");

  const input = readJoin(body);
  if (forSomeoneElse && input.point) throw new EventError(400, "Pick a neighborhood for them.");
  const id = me && !forSomeoneElse ? me : newSecret(6);
  const before = event.people.find((p) => p.id === id);
  const person: StoredPerson = {
    name: input.name,
    neighborhood: input.neighborhood,
    mode: input.mode,
    joinedAt: before?.joinedAt ?? now,
    ...(input.point && { sharedAt: now }),
  };

  const key = eventKey(code);
  const isNew = (await db("HSETNX", key, `person:${id}`, JSON.stringify(person))) === 1;
  let joined = event.people.length;
  if (isNew) {
    // The database adds and answers in one step, so two people can't take the last place.
    joined = Number(await db("HINCRBY", key, "joined", 1));
    if (joined > event.size) {
      await db("HDEL", key, `person:${id}`);
      await db("HINCRBY", key, "joined", -1);
      throw new EventError(409, `This group is full. Ask ${event.organizer} to make room.`);
    }
  } else {
    await db("HSET", key, `person:${id}`, JSON.stringify(person));
  }

  let newMember: Member | null = null;
  if (!me && !forSomeoneElse) {
    newMember = { id, token: newSecret(24) };
    await db("HSET", key, `token:${id}`, fingerprint(newMember.token));
  }

  // Save the location with its deletion time in the same step, so it can never be kept by accident.
  if (input.point) {
    await db("SET", locationKey(code, id), JSON.stringify(input.point), "EX", seconds(LOCATION_LIMIT));
  } else if (before?.sharedAt) {
    await db("DEL", locationKey(code, id));
  }

  // Once everyone is in, the shorter limit applies to every location.
  let fullAt = event.fullAt;
  if (fullAt === null && joined >= event.size) {
    await db("HSETNX", key, "fullAt", now);
    fullAt = now;
  }
  if (fullAt !== null) {
    const everyone = [...event.people.filter((p) => p.id !== id), { ...person, id }];
    await Promise.all(
      everyone
        .filter((p) => p.sharedAt)
        .map((p) => db("EXPIREAT", locationKey(code, p.id), seconds(locationDeletedAt(p.sharedAt!, fullAt)))),
    );
  }
  await db("EXPIREAT", key, seconds(eventDeletedAt(event.meetAt, event.createdAt)));
  return { member: newMember, isNew, sharedLocation: Boolean(input.point) };
}

/** People can remove themselves. The organizer can remove anyone. */
export async function removePerson(db: Command, code: string, member: Member | null, id: unknown) {
  const event = await load(db, code);
  const me = identify(event, member);
  if (typeof id !== "string" || !me || (me !== ORGANIZER && me !== id)) {
    throw new EventError(403, "Only the organizer can remove someone else.");
  }
  await refuseIfLocked(db, event);
  const removed = await db("HDEL", eventKey(code), `person:${id}`);
  await db("DEL", locationKey(code, id));
  if (id !== ORGANIZER) await db("HDEL", eventKey(code), `token:${id}`);
  if (removed === 1) await db("HINCRBY", eventKey(code), "joined", -1);
}

const TRY_AGAIN = "We couldn't get travel times just now. Please try again in a few minutes.";

/** Works out the midpoint once, saves it without any travel times, and deletes every location. */
export async function findEventMidpoint(
  db: Command,
  code: string,
  member: Member | null,
  google: { apiKey: string | null } | null,
): Promise<{ times: Times | null; found: boolean }> {
  // Only one person can hold this at a time. It clears itself if something crashes.
  if ((await db("SET", lockKey(code), 1, "NX", "EX", 60)) !== "OK") {
    throw new EventError(409, "Someone is already finding the midpoint. It'll appear here in a few seconds.");
  }
  try {
    const event = await load(db, code);
    const me = identify(event, member);
    if (event.result) return { times: null, found: false };
    if (!canFind(event, me)) {
      throw new EventError(403, "The organizer can find the midpoint now, or anyone can once everyone has joined.");
    }

    const people: (Person & { id: string })[] = await Promise.all(
      event.people.map(async (p) => {
        const saved = p.sharedAt ? ((await db("GET", locationKey(code, p.id))) as string | null) : null;
        return { id: p.id, from: p.neighborhood, mode: p.mode, ...(saved && { exact: JSON.parse(saved) as Point }) };
      }),
    );
    const answer = await calculate(people, fromNewYork(event.meetAt), google && { ...google, db });
    if (!answer.ok) {
      if (answer.problem === "limit") throw new EventError(429, LIMIT_MESSAGE, "monthly limit reached");
      throw new EventError(503, TRY_AGAIN, answer.problem === "google" ? "failed: Google" : "failed: counter");
    }

    const { spot, decidedBy, reason, reasonWithTimes, trips } = answer.result;
    const foundBy = event.people.find((p) => p.id === me)?.name ?? event.organizer;
    // Delete locations first, so they're gone even if saving the result fails.
    await db("DEL", ...event.people.map((p) => locationKey(code, p.id)));
    await db("HSET", eventKey(code), "result", JSON.stringify({ spot, decidedBy, reason, foundBy, counted: people.map((p) => p.id) }));
    await db("EXPIREAT", eventKey(code), seconds(eventDeletedAt(event.meetAt, event.createdAt)));
    return { found: true, times: { reason: reasonWithTimes, trips: trips.map((t, i) => ({ id: people[i].id, ...t })) } };
  } finally {
    await db("DEL", lockKey(code));
  }
}

/**
 * Saves one fairness answer per person, with no names, starting points or event
 * link. True if it's their first.
 */
export async function answerFairness(
  db: Command,
  code: string,
  member: Member | null,
  fair: boolean,
  publicSite: boolean,
  now = new Date(),
): Promise<boolean> {
  const event = await load(db, code);
  const me = identify(event, member);
  if (!me || !event.result) throw new EventError(403, "Only people in this group can answer.");

  const key = feedbackKey(now, publicSite);
  const field = `${toNewYork(now).slice(8, 10)} ${newSecret(4)}`;
  if ((await db("HSETNX", eventKey(code), `answered:${me}`, `${key}|${field}`)) !== 1) return false;

  const { spot, decidedBy, counted } = event.result;
  const group = event.people.filter((p) => counted.includes(p.id));
  const using = (mode: Mode) => group.filter((p) => p.mode === mode).length;
  const entry: FeedbackEntry = {
    fair,
    midpoint: getNeighborhood(spot).name,
    people: group.length,
    subway: using("subway"),
    car: using("car"),
    walking: using("walk"),
    won: decidedBy ?? "unknown",
  };
  await db("HSET", key, field, JSON.stringify(entry));
  return true;
}

/** Adds the spot someone would have preferred to their "no". */
export async function suggestBetter(db: Command, code: string, member: Member | null, better: unknown) {
  const event = await load(db, code);
  const me = identify(event, member);
  const spot = NEIGHBORHOODS.find((n) => n.id === better);
  if (!me || !event.result) throw new EventError(403, "Only people in this group can answer.");
  if (!spot || spot.id === event.result.spot) throw new EventError(400, "Choose a different neighborhood.");

  const [key, field] = (event.answered.get(me) ?? "").split("|");
  const saved = field ? ((await db("HGET", key, field)) as string | null) : null;
  const entry = saved ? (JSON.parse(saved) as FeedbackEntry) : null;
  if (!entry || entry.fair) throw new EventError(409, "We couldn't add that to your answer.");
  await db("HSET", key, field, JSON.stringify({ ...entry, better: spot.name }));
}
