import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { LIMIT_MESSAGE, MONTHLY_LOOKUPS, monthKey } from "../lib/allowance.ts";
import type { Member } from "../lib/event-types.ts";
import { answerFairness, createEvent, findEventMidpoint, joinEvent, removePerson, suggestBetter, viewEvent } from "../lib/events.ts";
import { memoryDb } from "../lib/memory-db.ts";
import { toNewYork } from "../lib/new-york-time.ts";
import { count, statsKey } from "../lib/stats.ts";

const HOUR = 3_600_000;
const START = Date.parse("2027-01-04T15:00:00Z");
let now = START;
let db = memoryDb(() => now);
let googleCalls: { origins: unknown }[] = [];
const realFetch = globalThis.fetch;
const realError = console.error;
let logs: string[] = [];

beforeEach(() => {
  now = START;
  db = memoryDb(() => now);
  googleCalls = [];
  logs = [];
  console.error = (...parts) => void logs.push(parts.join(" "));
  globalThis.fetch = (async (_: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    googleCalls.push(body);
    return Response.json(
      body.destinations.map((_d: unknown, i: number) => ({ destinationIndex: i, condition: "ROUTE_EXISTS", duration: `${(10 + i) * 60}s`, distanceMeters: 1609 })),
    );
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

const GOOGLE = { apiKey: "test" };
// Somewhere specific, so a leak is easy to spot.
const HOME = { lat: 40.743219, lng: -73.977654 };
const LEAK = /40\.743|73\.978|73\.9776/;

const make = (size = 3, meetAt = "2027-01-08T19:00") => createEvent(db, { name: "Ana", size, meetAt }, now);
const join = (code: string, member: Member | null, extra: object = {}) =>
  joinEvent(db, code, member, { name: "Sam", mode: "subway", neighborhood: "soho", ...extra }, now);
const fails = (promise: Promise<unknown>, status: number) =>
  assert.rejects(promise, (e: { status?: number }) => e.status === status);

test("friends join from their own phones and everyone sees who's in", async () => {
  const { code, member: ana } = await make();
  await join(code, ana, { name: "Ana" });
  const { member: sam } = await join(code, null);
  assert.ok(sam);
  const seen = await viewEvent(db, code, sam, now);
  assert.deepEqual(seen.people.map((p) => p.name).sort(), ["Ana", "Sam"]);
  assert.equal(seen.you?.id, sam.id);
  assert.equal((await viewEvent(db, code, null, now)).you, null);
});

test("nobody's exact location reaches anyone's browser", async () => {
  const { code, member: ana } = await make();
  await join(code, ana, { name: "Ana", point: HOME, neighborhood: undefined });
  const view = await viewEvent(db, code, ana, now);
  assert.doesNotMatch(JSON.stringify(view), LEAK);
  assert.equal(view.people[0].neighborhood, "kips-bay");
  assert.equal(view.people[0].start, "phone");
});

test("saved locations are blurred to about a block", async () => {
  const { code, member: ana } = await make();
  await join(code, ana, { point: HOME });
  assert.equal(await db("GET", `location:${code}:organizer`), JSON.stringify({ lat: 40.743, lng: -73.978 }));
});

test("a location far from New York is turned away", async () => {
  const { code } = await make();
  await fails(join(code, null, { point: { lat: 34.05, lng: -118.24 } }), 400);
  assert.equal((await viewEvent(db, code, null, now)).people.length, 0);
});

test("the group can't go over its size, even if people join at the same moment", async () => {
  const { code } = await make(3);
  const tries = await Promise.allSettled(Array.from({ length: 10 }, () => join(code, null)));
  assert.equal(tries.filter((t) => t.status === "fulfilled").length, 3);
  assert.equal((await viewEvent(db, code, null, now)).people.length, 3);
});

test("the organizer can go ahead early, but friends can't until everyone's in", async () => {
  const { code, member: ana } = await make(3);
  await join(code, ana);
  const { member: sam } = await join(code, null);
  await fails(findEventMidpoint(db, code, sam, null), 403);
  assert.equal((await viewEvent(db, code, ana, now)).you?.canFind, true);
  await join(code, null);
  assert.equal((await viewEvent(db, code, sam, now)).you?.canFind, true);
  assert.ok((await findEventMidpoint(db, code, sam, null)).found);
});

test("someone with only the link can't find the midpoint, and a wrong token doesn't count", async () => {
  const { code } = await make(2);
  await join(code, null);
  await join(code, null);
  await fails(findEventMidpoint(db, code, null, null), 403);
  await fails(findEventMidpoint(db, code, { id: "organizer", token: "guess" }, null), 403);
  await fails(findEventMidpoint(db, code, { id: "constructor", token: "guess" }, null), 403);
});

test("two people tapping at once only pays for one calculation", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana);
  const { member: sam } = await join(code, null);
  const both = await Promise.allSettled([
    findEventMidpoint(db, code, ana, GOOGLE),
    findEventMidpoint(db, code, sam, GOOGLE),
  ]);
  assert.equal(both.filter((b) => b.status === "fulfilled" && b.value.found).length, 1);
  assert.equal(googleCalls.length, 2);
  assert.equal((await findEventMidpoint(db, code, ana, GOOGLE)).found, false);
  assert.equal(googleCalls.length, 2);
});

test("finding the midpoint deletes every location and saves no travel times", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana, { point: HOME });
  await join(code, null, { point: { lat: 40.72, lng: -73.99 } });
  const { times } = await findEventMidpoint(db, code, ana, GOOGLE);
  assert.equal(times?.trips.length, 2);
  assert.match(times!.reason, /\d+ min/);
  assert.deepEqual(db.keys().filter((k) => k.startsWith("location")), []);
  const saved = JSON.stringify(await db("HGETALL", `event:${code}`));
  assert.doesNotMatch(saved, /about \d|"minutes"|"miles"/);
  assert.doesNotMatch(saved, LEAK);
});

test("a phone location is used for the calculation and costs 16 lookups, a picked one 15", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana, { point: HOME });
  await join(code, null);
  await findEventMidpoint(db, code, ana, GOOGLE);
  assert.match(JSON.stringify(googleCalls.map((c) => c.origins)), /40\.743/);
  assert.equal(await db("GET", monthKey(new Date())), "31");
});

test("locations are deleted 2 hours after everyone has joined", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana, { point: HOME });
  now += 5 * HOUR;
  await join(code, null);
  now += 2 * HOUR - 1000;
  assert.equal((await viewEvent(db, code, ana, now)).people[0].start, "phone");
  assert.ok(await db("EXISTS", `location:${code}:organizer`));
  now += 1000;
  assert.equal((await viewEvent(db, code, ana, now)).people[0].start, "expired");
  assert.equal(await db("EXISTS", `location:${code}:organizer`), 0);
});

test("if someone never joins, locations are still deleted after 24 hours", async () => {
  const { code, member: ana } = await make(3);
  await join(code, ana, { point: HOME });
  now += 24 * HOUR;
  assert.equal(await db("EXISTS", `location:${code}:organizer`), 0);
});

test("after a location expires, the neighborhood is used and people can share again", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana, { point: HOME });
  await join(code, null);
  now += 3 * HOUR;
  await join(code, ana, { point: HOME });
  assert.equal((await viewEvent(db, code, ana, now)).people.find((p) => p.id === "organizer")?.start, "phone");
  now += 3 * HOUR;
  assert.ok((await findEventMidpoint(db, code, ana, GOOGLE)).found);
  const origins = JSON.stringify(googleCalls.map((c) => c.origins));
  assert.doesNotMatch(origins, LEAK);
  assert.match(origins, /40\.7415/);
});

test("the whole event is deleted a day after the meeting", async () => {
  const { code } = await make(2, "2027-01-08T19:00");
  now = Date.parse("2027-01-09T23:59:00Z");
  assert.ok(await viewEvent(db, code, null, now));
  now = Date.parse("2027-01-10T00:00:00Z");
  await fails(viewEvent(db, code, null, now), 404);
  assert.deepEqual(db.keys(), []);
});

test("nobody can join or leave after the midpoint is found", async () => {
  const { code, member: ana } = await make(3);
  await join(code, ana);
  const { member: sam } = await join(code, null);
  await findEventMidpoint(db, code, ana, null);
  await fails(join(code, null), 409);
  await fails(removePerson(db, code, sam, sam!.id), 409);
});

test("only the organizer can remove or add other people", async () => {
  const { code, member: ana } = await make(3);
  const { member: sam } = await join(code, null, { point: HOME });
  const { member: kai } = await join(code, null, { name: "Kai" });
  await fails(removePerson(db, code, kai, sam!.id), 403);
  await fails(join(code, kai, { forSomeoneElse: true }), 403);
  await removePerson(db, code, ana, sam!.id);
  assert.equal(await db("EXISTS", `location:${code}:${sam!.id}`), 0);
  await join(code, ana, { name: "Mo", forSomeoneElse: true });
  assert.deepEqual((await viewEvent(db, code, ana, now)).people.map((p) => p.name).sort(), ["Kai", "Mo"]);
});

test("changing your trip doesn't take a second place", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana);
  await join(code, ana, { neighborhood: "chelsea" });
  await join(code, null);
  const view = await viewEvent(db, code, ana, now);
  assert.equal(view.people.length, 2);
  assert.equal(view.people.find((p) => p.id === "organizer")?.neighborhood, "chelsea");
});

test("at the monthly limit people get the message, and can try again next month", async () => {
  await db("SET", monthKey(new Date()), MONTHLY_LOOKUPS - 10);
  const { code, member: ana } = await make(2);
  await join(code, ana);
  await join(code, null);
  await assert.rejects(findEventMidpoint(db, code, ana, GOOGLE), { status: 429, message: LIMIT_MESSAGE });
  assert.equal(googleCalls.length, 0);
  assert.equal((await viewEvent(db, code, ana, now)).result, null);
});

test("if Google is down, people can try again and no location is logged", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana, { point: HOME });
  await join(code, null);
  const working = globalThis.fetch;
  globalThis.fetch = (async () => new Response("40.743", { status: 500 })) as typeof fetch;
  await fails(findEventMidpoint(db, code, ana, GOOGLE), 503);
  assert.ok(logs.length > 0);
  assert.doesNotMatch(logs.join(), LEAK);
  globalThis.fetch = working;
  assert.ok((await findEventMidpoint(db, code, ana, GOOGLE)).found);
});

test("bad details are turned away", async () => {
  const good = { name: "Ana", size: 3, meetAt: "2027-01-08T19:00" };
  for (const bad of [{ name: " " }, { name: "x".repeat(31) }, { size: 8 }, { size: 1 }, { meetAt: "soon" }, { meetAt: "2026-12-01T19:00" }, { meetAt: "2028-01-01T19:00" }]) {
    await fails(createEvent(db, { ...good, ...bad }, now), 400);
  }
  const { code } = await make();
  for (const bad of [{ name: "" }, { mode: "boat" }, { neighborhood: "mars" }, { point: { lat: "x", lng: 1 } }]) {
    await fails(join(code, null, bad), 400);
  }
  await fails(viewEvent(db, "../../etc", null, now), 404);
});

const WHEN = new Date("2027-01-05T17:00:00Z");
const savedAnswers = async (key = "feedback:2027-01") =>
  ((await db("HGETALL", key)) as string[]).filter((_, i) => i % 2 === 1).map((v) => JSON.parse(v));

test("each person's fairness answer counts once", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana);
  await join(code, null);
  await fails(answerFairness(db, code, ana, true, true, WHEN), 403);
  await findEventMidpoint(db, code, ana, null);
  assert.equal(await answerFairness(db, code, ana, true, true, WHEN), true);
  assert.equal(await answerFairness(db, code, ana, false, true, WHEN), false);
  await fails(answerFairness(db, code, null, true, true, WHEN), 403);
  assert.deepEqual((await savedAnswers()).map((a) => a.fair), [true]);
});

test("a saved answer describes the group but not who's in it or where they started", async () => {
  const { code, member: ana } = await make(4);
  await join(code, ana, { name: "Ana", point: HOME });
  await join(code, null, { name: "Sam", neighborhood: "williamsburg", mode: "car" });
  await findEventMidpoint(db, code, ana, GOOGLE);
  const { spot } = (await viewEvent(db, code, ana, now)).result!;
  await answerFairness(db, code, ana, false, true, WHEN);
  const better = spot === "soho" ? "chelsea" : "soho";
  await suggestBetter(db, code, ana, better);
  const [answer, ...others] = await savedAnswers();
  assert.equal(others.length, 0);
  assert.deepEqual(Object.keys(answer).sort(), ["better", "car", "fair", "midpoint", "people", "subway", "walking", "won"]);
  assert.deepEqual([answer.people, answer.subway, answer.car, answer.walking], [2, 1, 1, 0]);
  assert.equal(answer.better, better === "soho" ? "SoHo" : "Chelsea");
  assert.doesNotMatch(JSON.stringify(await db("HGETALL", "feedback:2027-01")), new RegExp(`Ana|Sam|Kips Bay|min|${code}`));
});

test("a better spot needs a no first, from someone in the group, and a different neighborhood", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana);
  const { member: sam } = await join(code, null);
  await findEventMidpoint(db, code, ana, null);
  const { spot } = (await viewEvent(db, code, ana, now)).result!;
  await fails(suggestBetter(db, code, ana, "midtown"), 409);
  await answerFairness(db, code, ana, true, true, WHEN);
  await fails(suggestBetter(db, code, ana, "midtown"), 409);
  await answerFairness(db, code, sam, false, true, WHEN);
  await fails(suggestBetter(db, code, sam, spot), 400);
  await fails(suggestBetter(db, code, sam, "mars"), 400);
  await fails(suggestBetter(db, code, null, "midtown"), 403);
  assert.equal((await savedAnswers()).some((a) => a.better), false);
});

test("events made before this change still work", async () => {
  const { code, member: ana } = await make(2);
  await join(code, ana);
  const { member: sam } = await join(code, null);
  await db("HSET", `event:${code}`, "answered:organizer", "1", "result", JSON.stringify({ spot: "soho", reason: "SoHo won.", foundBy: "Ana", counted: ["organizer", sam!.id] }));
  assert.equal((await viewEvent(db, code, ana, now)).you?.answered, true);
  await fails(suggestBetter(db, code, ana, "midtown"), 409);
  assert.equal(await answerFairness(db, code, sam, false, false, WHEN), true);
  assert.equal((await savedAnswers("feedback-test:2027-01"))[0].won, "unknown");
});

test("daily counts use New York days and keep test and public apart", async () => {
  const late = new Date("2027-01-06T03:00:00Z");
  assert.equal(toNewYork(late).slice(0, 10), "2027-01-05");
  await count(db, "links created", true, late);
  await count(db, "links created", true, late);
  await count(db, "links created", false, late);
  assert.equal(statsKey(late, true), "stats:2027-01");
  assert.deepEqual(await db("HGETALL", "stats:2027-01"), ["05 links created", "2"]);
  assert.deepEqual(await db("HGETALL", "stats-test:2027-01"), ["05 links created", "1"]);
});

test("a counting problem never breaks the app", async () => {
  await count(async () => { throw new Error("down"); }, "links created", true);
});
