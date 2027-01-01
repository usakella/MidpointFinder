import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { Member } from "../lib/event-types.ts";
import { MAX_ROUNDS, createEvent, findEventMidpoint, joinEvent, makeIdeas, saveVotes, saveWish, viewEvent } from "../lib/events.ts";
import { MONTHLY_SPEND } from "../lib/ideas-ai.ts";
import { memoryDb } from "../lib/memory-db.ts";
import { getNeighborhood, type SpotId } from "../lib/neighborhoods.ts";
import { MONTHLY_SEARCHES, readPlaces } from "../lib/place-search.ts";

const KEYS = { claude: "c", google: "g" };
const realFetch = globalThis.fetch;
const realError = console.error;
let db = memoryDb();
let spot: SpotId;
let sent: { to: "claude" | "google"; body: string }[] = [];
let logs: string[] = [];
let claudeStatus = 200;
let googleStatus = 200;
let pick: object;

const reply = (content: object) => ({
  id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "end_turn", stop_sequence: null,
  content: [{ type: "text", text: JSON.stringify(content) }],
  usage: { input_tokens: 1000, output_tokens: 200 },
});
const option = (ref: string, why = "Good for Person 1 and Person 2.") => ({ ref, kind: "Wine bar", why });
const place = (title: string, milesNorth: number) => {
  const { lat, lng } = getNeighborhood(spot);
  return {
    location: { latitude: lat + milesNorth / 69, longitude: lng },
    googleMapsLinks: { placeUrl: `https://www.google.com/maps/place/${encodeURIComponent(title)}` },
    attribution: { title },
  };
};

beforeEach(() => {
  db = memoryDb();
  sent = [];
  logs = [];
  claudeStatus = googleStatus = 200;
  pick = { suits_everyone: true, intro: "This suits you both.", options: [option("A0")] };
  console.error = (...parts) => void logs.push(parts.join(" "));
  globalThis.fetch = (async (url: string | URL | Request, init: RequestInit) => {
    const body = String(init.body);
    if (String(url).includes("anthropic")) {
      sent.push({ to: "claude", body });
      if (claudeStatus !== 200) return Response.json({ type: "error", error: { type: "x", message: "vegan SECRET" } }, { status: claudeStatus });
      return Response.json(reply(body.includes("Choose what to search for") ? { searches: ["wine bar with dinner", "quiet cafe"] } : pick));
    }
    sent.push({ to: "google", body });
    return Response.json({ summary: "**Near** [0] (4.6) and **Far** [1]", places: [place("Near", 0.2), place("Far", 3), place("Also near", 0.5)] }, { status: googleStatus });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

const fails = (promise: Promise<unknown>, status: number) => assert.rejects(promise, (e: { status?: number }) => e.status === status);
const spent = async () => Number((await db("GET", db.keys().find((k) => k.startsWith("ai-spend"))!)) ?? 0);

/** Two friends with a midpoint, using estimated times. */
async function group(answer = true) {
  const soon = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
  const { code, member: ana } = await createEvent(db, { name: "Ana", size: 2, meetAt: soon });
  await joinEvent(db, code, ana, { name: "Ana", mode: "subway", neighborhood: "red-hook" });
  const sam = (await joinEvent(db, code, null, { name: "Sam", mode: "car", neighborhood: "bayside" }, Date.now() + 1000)).member!;
  await findEventMidpoint(db, code, ana, null);
  spot = (await look(code, ana))!.result!.spot;
  if (answer) {
    await saveWish(db, code, ana, { wants: ["Food"], note: "vegan" });
    await saveWish(db, code, sam, { wants: ["Drinks"], note: "" });
  }
  return { code, ana, sam };
}
const look = (code: string, member: Member | null) => viewEvent(db, code, member, Date.now(), true);

test("one place that suits everyone is shown alone, with real names and Google's link", async () => {
  const { code, ana } = await group();
  pick = { suits_everyone: true, intro: "Person 2 can drink.", options: [option("A0"), option("A2")] };
  assert.equal(await makeIdeas(db, code, ana, {}, KEYS), true);
  const { latest } = (await look(code, ana)).ideas!;
  assert.equal(latest!.suitsEveryone, true);
  assert.deepEqual(latest!.options.map((o) => o.name), ["Near"]);
  assert.equal(latest!.options[0].url, "https://www.google.com/maps/place/Near");
  assert.equal(latest!.options[0].why, "Good for Ana and Sam.");
  assert.equal(latest!.intro, "Sam can drink.");
});

test("invented, repeated and faraway places are never shown, and there are at most 3", async () => {
  const { code, ana } = await group();
  pick = { suits_everyone: false, intro: "", options: ["A1", "Z9", "A0", "B0", "A2"].map((r) => option(r)) };
  await makeIdeas(db, code, ana, {}, KEYS);
  // A1 is 3 miles away, Z9 doesn't exist, and B0 is the same place as A0.
  assert.deepEqual((await look(code, ana)).ideas!.latest!.options.map((o) => o.name), ["Near", "Also near"]);
});

test("names and starting points never reach Claude or Google", async () => {
  const { code, ana } = await group();
  await makeIdeas(db, code, ana, {}, KEYS);
  await makeIdeas(db, code, ana, { change: "cheaper" }, KEYS);
  assert.ok(sent.length >= 8);
  for (const { body } of sent) assert.doesNotMatch(body, /\bAna\b|\bSam\b|Red Hook|red-hook|Bayside/);
  for (const { body } of sent.filter((s) => s.to === "google")) assert.doesNotMatch(body, /vegan/);
});

test("only people in the group can answer, ask or vote", async () => {
  const { code, ana } = await group();
  const stranger = { id: "organizer", token: "wrong" };
  for (const who of [null, stranger]) {
    await fails(saveWish(db, code, who, { wants: ["Food"] }), 403);
    await fails(makeIdeas(db, code, who, {}, KEYS), 403);
    await fails(saveVotes(db, code, who, { round: 1, picks: [0] }), 403);
  }
  assert.equal(sent.length, 0);
  assert.equal(await makeIdeas(db, code, ana, {}, KEYS), true);
});

test("someone has to answer first, and empty or very long answers are refused", async () => {
  const { code, ana } = await group(false);
  await fails(makeIdeas(db, code, ana, {}, KEYS), 400);
  await fails(saveWish(db, code, ana, { wants: ["Skydiving"], note: " " }), 400);
  await fails(saveWish(db, code, ana, { wants: ["Food"], note: "x".repeat(401) }), 400);
  assert.equal(sent.length, 0);
});

test("two people asking at once only pays for one list", async () => {
  const { code, ana, sam } = await group();
  const both = await Promise.allSettled([makeIdeas(db, code, ana, {}, KEYS), makeIdeas(db, code, sam, {}, KEYS)]);
  assert.equal(both.filter((b) => b.status === "fulfilled" && b.value).length, 1);
  assert.equal(sent.filter((s) => s.to === "claude").length, 2);
  assert.equal(await makeIdeas(db, code, sam, {}, KEYS), false);
});

test("everyone can vote for several, change their mind, and votes clear with a new list", async () => {
  const { code, ana, sam } = await group();
  pick = { suits_everyone: false, intro: "", options: [option("A0"), option("A2")] };
  await makeIdeas(db, code, ana, {}, KEYS);
  await saveVotes(db, code, ana, { round: 1, picks: [0, 1] });
  await saveVotes(db, code, sam, { round: 1, picks: [1] });
  assert.deepEqual((await look(code, ana)).ideas!.votes.map((v) => v.length), [1, 2]);
  await saveVotes(db, code, ana, { round: 1, picks: [] });
  assert.deepEqual((await look(code, ana)).ideas!.votes.map((v) => v.length), [0, 1]);
  await fails(saveVotes(db, code, ana, { round: 1, picks: [7] }), 400);
  await makeIdeas(db, code, sam, { change: "somewhere cheaper" }, KEYS);
  const { latest, votes } = (await look(code, ana)).ideas!;
  assert.deepEqual(latest!.change, { by: "Sam", text: "somewhere cheaper" });
  assert.deepEqual(votes, [[], []]);
  await fails(saveVotes(db, code, ana, { round: 1, picks: [0] }), 409);
});

test("each group gets a fixed number of lists", async () => {
  const { code, ana } = await group();
  await makeIdeas(db, code, ana, {}, KEYS);
  for (let i = 1; i < MAX_ROUNDS; i++) await makeIdeas(db, code, ana, { change: "again" }, KEYS);
  assert.equal((await look(code, ana)).ideas!.roundsLeft, 0);
  await fails(makeIdeas(db, code, ana, { change: "again" }, KEYS), 429);
});

test("spending is counted exactly, and nothing is asked once $5 could be passed", async () => {
  const { code, ana } = await group();
  await makeIdeas(db, code, ana, {}, KEYS);
  // Two calls of 1,000 tokens in and 200 out, at $4 and $20 per million.
  assert.equal(await spent(), 16_000);
  const key = db.keys().find((k) => k.startsWith("ai-spend"))!;
  await db("SET", key, MONTHLY_SPEND - 1000);
  const before = sent.length;
  await fails(makeIdeas(db, code, ana, { change: "more" }, KEYS), 429);
  assert.equal(sent.length, before);
  assert.equal(await spent(), MONTHLY_SPEND - 1000);
});

test("Google searches stop inside the free allowance", async () => {
  const { code, ana } = await group();
  await makeIdeas(db, code, ana, {}, KEYS);
  const key = db.keys().find((k) => k.startsWith("google-places"))!;
  assert.equal(await db("GET", key), "2");
  await db("SET", key, MONTHLY_SEARCHES - 1);
  const before = sent.filter((s) => s.to === "google").length;
  await fails(makeIdeas(db, code, ana, { change: "more" }, KEYS), 429);
  assert.equal(sent.filter((s) => s.to === "google").length, before);
});

test("failures are free when nothing was spent, can be retried, and never log what people wrote", async () => {
  const { code, ana } = await group();
  claudeStatus = 529;
  await fails(makeIdeas(db, code, ana, {}, KEYS), 503);
  assert.equal(await spent(), 0);
  claudeStatus = 200;
  googleStatus = 500;
  await fails(makeIdeas(db, code, ana, {}, KEYS), 503);
  assert.equal(await spent(), 8_000);
  googleStatus = 200;
  assert.equal(await makeIdeas(db, code, ana, {}, KEYS), true);
  assert.equal((await look(code, ana)).ideas!.roundsLeft, MAX_ROUNDS - 1);
  assert.equal(logs.length, 2);
  assert.doesNotMatch(logs.join(), /vegan|SECRET/);
});

test("without the keys, ideas stay hidden", async () => {
  const { code, ana } = await group();
  assert.equal((await viewEvent(db, code, ana)).ideas, null);
});

test("places need a name, a location and a real Google link", () => {
  spot = "soho";
  const good = place("Good", 0.1);
  const bad = [{ ...good, attribution: {} }, { ...good, location: undefined }, { ...good, googleMapsLinks: { placeUrl: "https://evil.example/google.com/" } }];
  assert.deepEqual(readPlaces({ places: [...bad, good] }, "soho", "q", "B").places.map((p) => p.ref), ["B3"]);
  assert.deepEqual(readPlaces({}, "soho", "q", "A").places, []);
});
