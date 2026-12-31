import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFairest, score } from "../lib/fairness.ts";
import { explain, findMidpoint, type Traveler } from "../lib/midpoint.ts";
import { NEIGHBORHOODS } from "../lib/neighborhoods.ts";
import { SEARCHES, routeLink, searchLink } from "../lib/places.ts";
import { getTrip, type Mode } from "../lib/travel.ts";

const MODES: Mode[] = ["subway", "car", "walk"];
const option = (spot: string, minutes: number[], miles = minutes) => ({
  spot,
  trips: minutes.map((m, i) => ({ minutes: m, miles: miles[i] })),
});

test("the shortest longest trip wins when its gap is under 15 minutes", () => {
  const w = pickFairest([option("A", [20, 30]), option("B", [32, 33])]);
  assert.equal(w.spot, "A");
  assert.equal(w.decidedBy, "fastest");
});

test("a 14 minute gap is fine, but 15 is worth evening out", () => {
  assert.equal(pickFairest([option("A", [16, 30]), option("B", [31, 32])]).spot, "A");
  const w = pickFairest([option("A", [15, 30]), option("B", [31, 32])]);
  assert.equal(w.spot, "B");
  assert.equal(w.decidedBy, "more-even");
});

test("evening out can add 4 minutes to the longest trip, but not 5", () => {
  assert.equal(pickFairest([option("A", [10, 30]), option("B", [34, 34])]).spot, "B");
  const w = pickFairest([option("A", [10, 30]), option("B", [35, 35])]);
  assert.equal(w.spot, "A");
  assert.equal(w.decidedBy, "nothing-better");
});

test("in groups of 5 or more, evening out can't slow most people down", () => {
  const four = [option("A", [10, 10, 15, 40]), option("B", [30, 30, 30, 42])];
  const five = [option("A", [10, 10, 15, 15, 40]), option("B", [30, 30, 30, 35, 42])];
  assert.equal(pickFairest(four).spot, "B");
  assert.equal(pickFairest(five).spot, "A");
});

test("ties go to the lowest total travel time", () => {
  assert.equal(pickFairest([option("A", [24, 25]), option("B", [15, 25])]).spot, "B");
  // Both B and C have a 2 minute gap. C adds up to less.
  assert.equal(pickFairest([option("A", [5, 30]), option("B", [32, 34]), option("C", [31, 33])]).spot, "C");
});

test("miles never affect the choice", () => {
  // B is far fewer miles, but A is quicker for both people.
  const w = pickFairest([option("A", [20, 22], [9, 9]), option("B", [40, 42], [1, 1])]);
  assert.equal(w.spot, "A");
});

test("one person is not a group", () => {
  assert.throws(() => pickFairest([option("A", [10])]));
});

test("every sample trip is believable and the same in both directions", () => {
  for (const a of NEIGHBORHOODS)
    for (const b of NEIGHBORHOODS)
      for (const mode of MODES) {
        const trip = getTrip(a.id, b.id, mode);
        const label = `${a.name} to ${b.name} by ${mode}`;
        assert.ok(trip.minutes >= 5 && trip.minutes <= 240, `${label}: ${trip.minutes} min`);
        assert.ok(trip.miles > 0 && trip.miles <= 12, `${label}: ${trip.miles} mi`);
        assert.deepEqual(trip, getTrip(b.id, a.id, mode), label);
      }
});

test("on every sample pair, the winner obeys the rule and is explained in one sentence", () => {
  for (const a of NEIGHBORHOODS)
    for (const b of NEIGHBORHOODS)
      for (const mode of MODES) {
        const people: Traveler[] = [{ from: a.id, mode }, { from: b.id, mode: "subway" }];
        const w = findMidpoint(people);
        const all = NEIGHBORHOODS.map((n) =>
          score({ spot: n.id, trips: people.map((p) => getTrip(p.from, n.id, p.mode)) }),
        );
        const best = Math.min(...all.map((s) => s.longest));
        assert.ok(w.longest <= best + 4);
        if (w.decidedBy === "fastest") assert.ok(w.longest === best && w.gap < 15);
        else for (const s of all.filter((x) => x.longest <= best + 4)) assert.ok(w.gap <= s.gap);
        assert.equal(explain(w).match(/\.(\s|$)/g)?.length, 1);
      }
});

test("Google Maps links name the midpoint and never where someone starts", () => {
  for (const n of NEIGHBORHOODS) {
    for (const s of SEARCHES) assert.ok(new URL(searchLink(n.id, s.what)).searchParams.get("query")?.includes(n.name));
    const route = new URL(routeLink(n.id, "subway"));
    assert.equal(route.searchParams.get("travelmode"), "transit");
    assert.equal(route.searchParams.has("origin"), false);
  }
});
