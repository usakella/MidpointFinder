import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { LIMIT_MESSAGE, type Command } from "./allowance.ts";
import { MAX_DAYS_AHEAD, calculate, tripsTo, type Person } from "./calculate.ts";
import { WANTS, type EventView, type IdeasView, type Member, type Times } from "./event-types.ts";
import { NEIGHBORHOODS, type NeighborhoodId } from "./neighborhoods.ts";
import { findIdeas, type Keys } from "./ideas-ai.ts";
import { formatMeetingTime, fromNewYork } from "./new-york-time.ts";
import { blurPoint, nearestNeighborhood, type Point } from "./start.ts";
import type { Stat } from "./stats.ts";
import { MODES, type Mode } from "./travel.ts";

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
  answered: Set<string>;
  result: EventView["result"];
  wishes: Map<string, { wants: string[]; note: string }>;
  ideas: IdeasView["latest"];
  rounds: number;
  /** Votes by person, as "<round>:<option>,<option>". */
  votes: Map<string, string>;
};

const eventKey = (code: string) => `event:${code}`;
const locationKey = (code: string, id: string) => `location:${code}:${id}`;
const lockKey = (code: string) => `finding:${code}`;
const ideasLockKey = (code: string) => `finding-ideas:${code}`;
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
      throw new EventError(400, "You look too far from New York City for this version. Search for a neighborhood instead.");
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
  const answered = new Set<string>();
  const wishes: Stored["wishes"] = new Map();
  const votes: Stored["votes"] = new Map();
  for (const [field, value] of fields) {
    const [kind, id] = field.split(":");
    if (kind === "person") people.push({ id, ...(JSON.parse(value) as StoredPerson) });
    if (kind === "token") tokens[id] = value;
    if (kind === "answered") answered.add(id);
    if (kind === "wish") wishes.set(id, JSON.parse(value));
    if (kind === "vote") votes.set(id, value);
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
    wishes,
    votes,
    ideas: fields.has("ideas") ? JSON.parse(fields.get("ideas")!) : null,
    rounds: Number(fields.get("rounds") ?? 0),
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

/** The most lists one group can ask for. Each costs real money. */
export const MAX_ROUNDS = 5;

function viewIdeas(event: Stored, finding: boolean): IdeasView {
  const latest = event.ideas;
  return {
    answers: [...event.wishes].map(([id, w]) => ({ id, ...w })),
    latest,
    votes: (latest?.options ?? []).map((_, option) =>
      [...event.votes].filter(([, vote]) => {
        const [round, picks] = vote.split(":");
        return Number(round) === latest!.round && picks.split(",").includes(String(option));
      }).map(([id]) => id),
    ),
    roundsLeft: Math.max(0, MAX_ROUNDS - event.rounds),
    finding,
  };
}

function toView(event: Stored, id: string | null, now: number, ideas: IdeasView | null): EventView {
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
      unclaimed: !Object.hasOwn(event.tokens, p.id),
    })),
    result: event.result,
    ideas,
    you: id && {
      id,
      organizer: id === ORGANIZER,
      joined: event.people.some((p) => p.id === id),
      canFind: canFind(event, id),
      answered: event.answered.has(id),
    },
  } as EventView;
}

/** `withIdeas` is false when the keys for group ideas aren't set up. */
export async function viewEvent(db: Command, code: string, member: Member | null, now = Date.now(), withIdeas = false) {
  const event = await load(db, code);
  const ideas = withIdeas && event.result ? viewIdeas(event, Boolean(await db("EXISTS", ideasLockKey(code)))) : null;
  return toView(event, identify(event, member), now, ideas);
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

/** Lets a friend take over the place the organizer added for them, even after the midpoint is found. */
export async function claimPerson(db: Command, code: string, member: Member | null, id: unknown): Promise<Member> {
  const event = await load(db, code);
  if (identify(event, member)) throw new EventError(409, "You're already in this group on this phone.");
  const person = event.people.find((p) => p.id === id);
  if (!person) throw new EventError(404, "That person isn't in this group any more.");
  const claimed: Member = { id: person.id, token: newSecret(24) };
  // The database only saves the first one, so two phones can't both be the same person.
  if ((await db("HSETNX", eventKey(code), `token:${person.id}`, fingerprint(claimed.token))) !== 1) {
    throw new EventError(409, `Someone is already using this link as ${person.name}.`);
  }
  return claimed;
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

const NO_SPOT = "We couldn't find a spot everyone can get to. Try changing how someone is travelling.";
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
      if (answer.problem === "no spot") throw new EventError(422, NO_SPOT, "failed: no spot");
      throw new EventError(503, TRY_AGAIN, answer.problem === "google" ? "failed: Google" : "failed: counter");
    }

    const { spot, reason, reasonWithTimes, trips } = answer.result;
    const foundBy = event.people.find((p) => p.id === me)?.name ?? event.organizer;
    // Delete locations first, so they're gone even if saving the result fails.
    await db("DEL", ...event.people.map((p) => locationKey(code, p.id)));
    await db("HSET", eventKey(code), "result", JSON.stringify({ spot, reason, foundBy, counted: people.map((p) => p.id) }));
    await db("EXPIREAT", eventKey(code), seconds(eventDeletedAt(event.meetAt, event.createdAt)));
    return { found: true, times: { reason: reasonWithTimes, trips: trips.map((t, i) => ({ id: people[i].id, ...t })) } };
  } finally {
    await db("DEL", lockKey(code));
  }
}

/** How many times one person can load the times for an event. Each one uses lookups. */
export const MAX_TIMES_VIEWS = 5;

const NO_TIMES = "We can't show travel times right now. Your route button still works.";

/** Everyone's times to the midpoint, looked up again for this person. Nothing is saved. */
export async function lookUpTimes(db: Command, code: string, member: Member | null, google: { apiKey: string | null } | null): Promise<Times> {
  const event = await load(db, code);
  const me = identify(event, member);
  const { result } = event;
  if (!me || !result?.counted.includes(me)) throw new EventError(403, "Only people in this group can see travel times.");
  if (Number(await db("HINCRBY", eventKey(code), `views:${me}`, 1)) > MAX_TIMES_VIEWS) throw new EventError(429, NO_TIMES);

  // Phone locations are gone by now, so this measures from the middle of each neighborhood.
  const people = event.people.filter((p) => result.counted.includes(p.id));
  const trips = await tripsTo(
    people.map((p) => ({ from: p.neighborhood, mode: p.mode })),
    people.findIndex((p) => p.id === me),
    result.spot,
    fromNewYork(event.meetAt),
    google && { ...google, db },
  );
  if (!trips) throw new EventError(503, NO_TIMES);
  return { reason: result.reason, trips: trips.flatMap((t, i) => (t ? [{ id: people[i].id, ...t }] : [])) };
}

/** Counts each person's answer once. True if it's their first. */
export async function answerFairness(db: Command, code: string, member: Member | null): Promise<boolean> {
  const event = await load(db, code);
  const me = identify(event, member);
  if (!me || !event.result) throw new EventError(403, "Only people in this group can answer.");
  return (await db("HSETNX", eventKey(code), `answered:${me}`, 1)) === 1;
}

// ---------- Ideas for what to do ----------

async function loadForIdeas(db: Command, code: string, member: Member | null) {
  const event = await load(db, code);
  const me = identify(event, member);
  const { result } = event;
  if (!me || !result?.counted.includes(me)) throw new EventError(403, "Only people in this group can do that.");
  return { event, me, result };
}

function readNote(value: unknown, most: number): string {
  const note = typeof value === "string" ? value.trim() : "";
  if (note.length > most) throw new EventError(400, `Keep it under ${most} characters.`);
  return note;
}

/** Saves what someone is up for. They can change it until the first list appears. */
export async function saveWish(db: Command, code: string, member: Member | null, body: Record<string, unknown>) {
  const { event, me } = await loadForIdeas(db, code, member);
  if (event.ideas) throw new EventError(409, "The ideas are in. Ask for a change below the list instead.");
  const wants = WANTS.filter((w) => Array.isArray(body.wants) && body.wants.includes(w));
  const note = readNote(body.note, 400);
  if (wants.length === 0 && !note) throw new EventError(400, "Tap at least one thing you're up for.");
  await db("HSET", eventKey(code), `wish:${me}`, JSON.stringify({ wants, note }));
}

/** Everyone can vote for as many options as they like, and change their mind. */
export async function saveVotes(db: Command, code: string, member: Member | null, body: Record<string, unknown>) {
  const { event, me } = await loadForIdeas(db, code, member);
  if (!event.ideas || body.round !== event.ideas.round) throw new EventError(409, "There's a newer list. Please vote on that one.");
  const count = event.ideas.options.length;
  const picks = Array.isArray(body.picks) ? [...new Set(body.picks)] : [];
  if (picks.some((p) => !Number.isInteger(p) || p < 0 || p >= count)) throw new EventError(400, "Choose from the list.");
  await db("HSET", eventKey(code), `vote:${me}`, `${event.ideas.round}:${picks.join(",")}`);
}

/** Makes the first list, or a new one when someone asks for a change. */
export async function makeIdeas(db: Command, code: string, member: Member | null, body: Record<string, unknown>, keys: Keys) {
  if ((await db("SET", ideasLockKey(code), 1, "NX", "EX", 75)) !== "OK") {
    throw new EventError(409, "Ideas are already on the way. They'll appear here in a few seconds.");
  }
  try {
    const { event, me, result } = await loadForIdeas(db, code, member);
    const text = readNote(body.change, 200);
    // Someone else got there first. Their list is on its way to this phone.
    if (event.ideas && !text) return false;
    if (event.wishes.size === 0) throw new EventError(400, "Someone needs to say what they're up for first.");
    if (event.rounds >= MAX_ROUNDS) throw new EventError(429, `Each group gets ${MAX_ROUNDS} lists, and you've used them all.`);

    const people = event.people.filter((p) => result.counted.includes(p.id));
    const answered = people.filter((p) => event.wishes.has(p.id));
    const outcome = await findIdeas(
      {
        wishes: answered.map((p) => event.wishes.get(p.id)!),
        silent: people.length - answered.length,
        spot: result.spot,
        when: formatMeetingTime(event.meetAt),
        ...(event.ideas && text && { change: { text, seen: event.ideas.options.map((o) => o.name) } }),
      },
      keys,
      db,
    );
    if (!outcome.ok) {
      if (outcome.problem === "limit") throw new EventError(429, "We've used up this month's ideas. You can still search Google Maps below.", "ideas limit reached");
      throw new EventError(503, "We couldn't get ideas just now. Try again, or search Google Maps below.", "failed: ideas");
    }
    // Claude only knows "Person 1", so put the real names back here.
    const named = (words: string) => words.replace(/\bPerson (\d+)\b/g, (same, n) => answered[Number(n) - 1]?.name ?? same);
    const round = Number(await db("HINCRBY", eventKey(code), "rounds", 1));
    const { ideas } = outcome;
    await db("HSET", eventKey(code), "ideas", JSON.stringify({
      round,
      suitsEveryone: ideas.suitsEveryone,
      intro: named(ideas.intro),
      options: ideas.options.map((o) => ({ ...o, why: named(o.why) })),
      ...(event.ideas && text && { change: { by: people.find((p) => p.id === me)!.name, text } }),
    }));
    return true;
  } finally {
    await db("DEL", ideasLockKey(code));
  }
}
