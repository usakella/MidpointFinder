import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { LIMIT_MESSAGE, LOOKUPS_PER_PERSON, MONTHLY_LOOKUPS, monthKey, reserve, type Command } from "../lib/allowance.ts";
import { calculate, readQuestion, UNAVAILABLE_MESSAGE, type Question } from "../lib/calculate.ts";
import { buildRequest, readResponse } from "../lib/google.ts";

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

const pair: Question = {
  people: [{ from: "soho", mode: "car" }, { from: "chelsea", mode: "subway" }],
  meetAt: new Date("2027-01-08T00:00:00Z"),
};

test("a person takes one lookup per spot besides their own", async () => {
  const calls = fakeGoogle();
  await calculate(pair, true, { apiKey: "test", command: counter().command });
  for (const body of calls) assert.equal(JSON.parse(body).destinations.length, LOOKUPS_PER_PERSON);
});

test("the limit is 330 people, inside Google's 5,000 free lookups", () => {
  assert.equal(MONTHLY_LOOKUPS / LOOKUPS_PER_PERSON, 330);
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

test("at the limit, people see the message and Google is never called", async () => {
  const calls = fakeGoogle();
  const { command } = counter(MONTHLY_LOOKUPS - 15);
  const answer = await calculate(pair, true, { apiKey: "test", command });
  assert.deepEqual(answer, { ok: false, status: 429, message: LIMIT_MESSAGE });
  assert.equal(calls.length, 0);
});

test("if the counter is broken, Google is never called", async () => {
  console.error = () => {};
  const calls = fakeGoogle();
  for (const command of [
    async () => { throw new Error("down"); },
    async () => null,
    async () => "oops",
  ]) {
    const answer = await calculate(pair, true, { apiKey: "test", command });
    assert.equal(answer.ok, false);
  }
  assert.equal(calls.length, 0);
});

test("with room left, Google's times decide and every lookup is counted", async () => {
  const calls = fakeGoogle();
  const { db, command } = counter();
  const answer = await calculate(pair, true, { apiKey: "test", command });
  assert.ok(answer.ok);
  assert.equal(answer.result.source, "google");
  assert.equal(answer.result.spot, "williamsburg");
  assert.equal(answer.result.trips[0].minutes, 10);
  assert.equal(calls.length, 2);
  assert.equal(db.used, 30);
});

test("switched off, it uses sample data and never calls Google", async () => {
  const calls = fakeGoogle();
  const answer = await calculate(pair, false, { apiKey: "test", command: counter().command });
  assert.ok(answer.ok);
  assert.equal(answer.result.source, "sample");
  assert.equal(calls.length, 0);
});

test("when Google fails, people are told and no location is logged", async () => {
  const logs: string[] = [];
  console.error = (...parts) => void logs.push(parts.join(" "));
  fakeGoogle(500);
  const answer = await calculate(pair, true, { apiKey: "test", command: counter().command });
  assert.deepEqual(answer, { ok: false, status: 503, message: UNAVAILABLE_MESSAGE });
  assert.doesNotMatch(logs.join(), /soho|chelsea|40\.|73\.|74\./i);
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

test("a spot with no route is left out", () => {
  const trips = readResponse([{ destinationIndex: 1, condition: "ROUTE_NOT_FOUND" }, { condition: "ROUTE_EXISTS", duration: "90s" }], 2);
  assert.deepEqual(trips, [{ minutes: 2, miles: 0 }, null]);
});

test("bad requests are turned away", () => {
  const good = { people: pair.people, meetAt: "2027-01-08T00:00:00Z" };
  assert.ok(readQuestion(good, NOW));
  assert.equal(readQuestion(null, NOW), null);
  assert.equal(readQuestion({ ...good, meetAt: "soon" }, NOW), null);
  assert.equal(readQuestion({ ...good, meetAt: "2028-01-08T00:00:00Z" }, NOW), null);
  assert.equal(readQuestion({ ...good, people: Array(8).fill(pair.people[0]) }, NOW), null);
  assert.equal(readQuestion({ ...good, people: [pair.people[0], { from: "mars", mode: "car" }] }, NOW), null);
});
