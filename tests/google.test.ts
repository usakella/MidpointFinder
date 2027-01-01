import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { LOOKUPS_PER_PERSON, MONTHLY_LOOKUPS, monthKey, reserve, type Command } from "../lib/allowance.ts";
import { calculate, lookupsNeeded, type Person } from "../lib/calculate.ts";
import { buildRequest, fetchAllTrips, fetchRoute, readResponse } from "../lib/google.ts";
import { shortlist } from "../lib/midpoint.ts";

const NOW = new Date("2027-01-05T15:00:00Z");
const realFetch = globalThis.fetch;
const realError = console.error;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

/** A stand-in for the counter database. */
function counter(start = 0) {
  const db = { used: start };
  const command: Command = async (name, _key, amount) => {
    if (name === "INCRBY") return (db.used += Number(amount));
    if (name === "DECRBY") return (db.used -= Number(amount));
    return String(db.used);
  };
  return { db, command };
}

/** A stand-in for Google: every spot is 20 minutes away, except the first, which is 10. */
function fakeGoogle(status = 200) {
  const calls: string[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    calls.push(String(init.body));
    const elements = JSON.parse(String(init.body)).destinations.map((_: unknown, i: number) => ({
      ...(i > 0 && { destinationIndex: i }),
      condition: "ROUTE_EXISTS",
      duration: i === 0 ? "600s" : "1200s",
      distanceMeters: 1609,
    }));
    return new Response(JSON.stringify(elements), { status });
  }) as typeof fetch;
  return calls;
}

const PAIR: Person[] = [{ from: "soho", mode: "car" }, { from: "upper-west-side", mode: "subway" }];
const MEET_AT = new Date("2027-01-08T00:00:00Z");

test("the limit is at least 330 people, inside Google's 5,000 free lookups", () => {
  assert.equal(Math.floor(MONTHLY_LOOKUPS / LOOKUPS_PER_PERSON), 330);
  assert.ok(MONTHLY_LOOKUPS < 5000);
});

test("the last person allowed gets in and the next one doesn't", async () => {
  const { db, command } = counter(MONTHLY_LOOKUPS - 15);
  assert.equal(await reserve(15, command), true);
  assert.equal(await reserve(15, command), false);
  assert.equal(db.used, MONTHLY_LOOKUPS);
});

test("many groups at the same moment can't go over the limit", async () => {
  const { db, command } = counter();
  const answers = await Promise.all(Array.from({ length: 400 }, () => reserve(15, command)));
  assert.ok(answers.filter(Boolean).length <= 330);
  assert.ok(db.used <= MONTHLY_LOOKUPS);
});

test("the month changes at midnight Pacific time, like Google's", () => {
  assert.equal(monthKey(new Date("2027-02-01T07:59:00Z")), "google-lookups:2027-01");
  assert.equal(monthKey(new Date("2027-02-01T08:00:00Z")), "google-lookups:2027-02");
});

test("at the limit, Google is never called", async () => {
  const calls = fakeGoogle();
  const { command } = counter(MONTHLY_LOOKUPS - 15);
  assert.deepEqual(await calculate(PAIR, MEET_AT, { apiKey: "test", db: command }), { ok: false, problem: "limit" });
  assert.equal(calls.length, 0);
});

test("if the counter is broken, Google is never called", async () => {
  console.error = () => {};
  const calls = fakeGoogle();
  for (const db of [
    async () => { throw new Error("down"); },
    async () => null,
    async () => "oops",
  ]) {
    assert.deepEqual(await calculate(PAIR, MEET_AT, { apiKey: "test", db }), { ok: false, problem: "counter" });
  }
  assert.equal(calls.length, 0);
});

test("with room left, Google's times decide and every lookup is counted", async () => {
  const calls = fakeGoogle();
  const { db, command } = counter();
  const answer = await calculate(PAIR, MEET_AT, { apiKey: "test", db: command });
  assert.ok(answer.ok);
  assert.equal(answer.result.spot, shortlist(PAIR)[0]);
  assert.equal(answer.result.trips[0].minutes, 10);
  assert.equal(calls.length, 2);
  // 15 spots each, less their own neighborhood if it made the shortlist.
  const own = PAIR.filter((p) => shortlist(PAIR).some((s) => s === p.from)).length;
  assert.equal(db.used, 30 - own);
  assert.equal(calls.reduce((sum, c) => sum + JSON.parse(c).destinations.length, 0), db.used);
});

test("a close group also gets walking times, every one is counted, and the quicker way is used", async () => {
  const people: Person[] = [{ from: "kips-bay", mode: "subway" }, { from: "midtown", mode: "subway-bus" }];
  const calls: { travelMode: string; destinations: unknown[] }[] = [];
  globalThis.fetch = (async (_: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    calls.push(body);
    const duration = body.travelMode === "WALK" ? "720s" : "1200s";
    return Response.json(body.destinations.map((_: unknown, i: number) => ({ destinationIndex: i, condition: "ROUTE_EXISTS", duration })));
  }) as typeof fetch;
  const { db, command } = counter();
  const answer = await calculate(people, MEET_AT, { apiKey: "test", db: command });
  assert.ok(answer.ok);
  // Every walk is 12 minutes, so Kips Bay wins: one person is already there.
  assert.equal(answer.result.spot, "kips-bay");
  assert.deepEqual(answer.result.trips.map((t) => [t.minutes, t.onFoot]), [[5, undefined], [12, true]]);
  assert.equal(calls.filter((c) => c.travelMode === "WALK").length, 2);
  assert.equal(calls.reduce((sum, c) => sum + c.destinations.length, 0), db.used);
  assert.equal(db.used, lookupsNeeded(people));
  assert.ok(db.used <= 45, `${db.used} lookups`);
});

test("switched off, it uses sample data and never calls Google", async () => {
  const calls = fakeGoogle();
  assert.ok((await calculate(PAIR, MEET_AT, null)).ok);
  assert.equal(calls.length, 0);
});

test("requests ask for the right kind of trip and time", () => {
  const meetAt = new Date("2027-01-08T00:00:00Z");
  const subway = buildRequest("soho", ["midtown"], "subway", meetAt, NOW);
  assert.ok("arrivalTime" in subway && subway.arrivalTime === "2027-01-08T00:00:00.000Z");
  const car = buildRequest("soho", ["midtown"], "car", meetAt, NOW);
  assert.ok("departureTime" in car && car.departureTime === "2027-01-07T23:30:00.000Z");
  const late = buildRequest("soho", ["midtown"], "car", NOW, NOW);
  assert.ok("departureTime" in late && new Date(late.departureTime) > NOW);
});

test("subway stays subway only, and rail is added just for New Jersey and Staten Island", async () => {
  const calls = fakeGoogle();
  const asked = () =>
    calls.splice(0).map((c) => {
      const body = JSON.parse(c);
      return [body.transitPreferences?.allowedTravelModes.join("+"), body.destinations.length];
    }).sort();
  await fetchAllTrips("soho", "soho", "subway", MEET_AT, "k", ["midtown", "jersey-city", "chelsea"]);
  assert.deepEqual(asked(), [["RAIL", 1], ["SUBWAY", 2]]);
  await fetchAllTrips("soho", "soho", "subway-bus", MEET_AT, "k", ["midtown", "chelsea"]);
  assert.deepEqual(asked(), [["SUBWAY+BUS", 2]]);
  await fetchAllTrips("journal-square", "journal-square", "subway-bus", MEET_AT, "k", ["midtown", "chelsea"]);
  assert.deepEqual(asked(), [["RAIL+BUS", 2]]);
  await fetchAllTrips("journal-square", "journal-square", "car", MEET_AT, "k", ["midtown", "jersey-city"]);
  assert.deepEqual(asked(), [[undefined, 2]]);
});

test("trips stay matched to their spots when they're asked for in two requests", async () => {
  globalThis.fetch = (async (_: string, init: RequestInit) =>
    Response.json(JSON.parse(String(init.body)).destinations.map((d: { waypoint: { location: { latLng: { latitude: number } } } }, i: number) => ({
      destinationIndex: i, condition: "ROUTE_EXISTS", duration: `${Math.round((d.waypoint.location.latLng.latitude - 40) * 1000) * 60}s`,
    })))) as typeof fetch;
  const trips = await fetchAllTrips("soho", "soho", "subway", MEET_AT, "k", ["midtown", "jersey-city", "soho", "chelsea"]);
  assert.deepEqual(trips.map((t) => t?.minutes ?? null), [755, 720, null, 746]);
});

test("if nobody can reach the same spot, Google is never asked", async () => {
  const calls = fakeGoogle();
  const { db, command } = counter();
  const people: Person[] = [{ from: "jersey-city", mode: "walk" }, { from: "soho", mode: "walk" }];
  assert.deepEqual(await calculate(people, MEET_AT, { apiKey: "test", db: command }), { ok: false, problem: "no spot" });
  assert.equal(calls.length + db.used, 0);
});

test("the route check names each train or bus", async () => {
  let sent = { origin: {}, transitPreferences: {} };
  const line = (nameShort: string, type: string) => ({ transitDetails: { transitLine: { nameShort, vehicle: { type } } } });
  globalThis.fetch = (async (_: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body));
    return Response.json({ routes: [{ duration: "1830s", legs: [{ steps: [{}, line("PATH", "HEAVY_RAIL"), line("L", "SUBWAY")] }] }] });
  }) as typeof fetch;
  assert.deepEqual(await fetchRoute("jersey-city", "bushwick", "subway", MEET_AT, "k"), { minutes: 31, lines: ["PATH (HEAVY_RAIL)", "L (SUBWAY)"] });
  assert.deepEqual(sent.origin, { location: { latLng: { latitude: 40.7196, longitude: -74.0431 } } });
  assert.deepEqual(sent.transitPreferences, { allowedTravelModes: ["RAIL"] });
  globalThis.fetch = (async () => Response.json({})) as typeof fetch;
  assert.equal(await fetchRoute("soho", "midtown", "subway", MEET_AT, "k"), null);
});

test("a spot with no route is left out", () => {
  const trips = readResponse([{ destinationIndex: 1, condition: "ROUTE_NOT_FOUND" }, { condition: "ROUTE_EXISTS", duration: "90s" }], 2);
  assert.deepEqual(trips, [{ minutes: 2, miles: 0 }, null]);
});
