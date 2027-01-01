import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFairest, score } from "../lib/fairness.ts";
import { SPOTS_CHECKED, explain, findMidpoint, shortlist, type Traveler } from "../lib/midpoint.ts";
import { MEETING_SPOTS, NEIGHBORHOODS, getNeighborhood, searchNeighborhoods } from "../lib/neighborhoods.ts";
import { SEARCHES, routeLink, searchLink } from "../lib/places.ts";
import { MODES, getTrip, type Trip } from "../lib/travel.ts";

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

test("every estimate is believable and the same in both directions", () => {
  for (const a of NEIGHBORHOODS)
    for (const b of MEETING_SPOTS)
      for (const mode of MODES) {
        const trip = getTrip(a.id, b.id, mode);
        const label = `${a.name} to ${b.name} by ${mode}`;
        assert.deepEqual(trip, getTrip(b.id, a.id, mode), label);
        if (mode !== "walk") assert.ok(trip, label);
        if (!trip) continue;
        assert.ok(trip.minutes >= 5 && trip.minutes <= 600, `${label}: ${trip.minutes} min`);
        assert.ok(trip.miles > 0 && trip.miles <= 40, `${label}: ${trip.miles} mi`);
      }
});

test("on every pair of meeting spots, the winner obeys the rule and is explained in one sentence", () => {
  for (const a of MEETING_SPOTS)
    for (const b of MEETING_SPOTS)
      for (const mode of MODES) {
        const people: Traveler[] = [{ from: a.id, mode }, { from: b.id, mode: "subway" }];
        const w = findMidpoint(people);
        assert.ok(w, `${a.name} and ${b.name}`);
        const all = MEETING_SPOTS.map((n) => people.map((p) => getTrip(p.from, n.id, p.mode)))
          .filter((trips): trips is Trip[] => trips.every((t) => t !== null))
          .map((trips) => score({ spot: "", trips }));
        const best = Math.min(...all.map((s) => s.longest));
        assert.ok(w.longest <= best + 4);
        if (w.decidedBy === "fastest") assert.ok(w.longest === best && w.gap < 15);
        assert.equal(explain(w).replace("St. George", "St George").match(/\.(\s|$)/g)?.length, 1);
      }
});

test("two people anywhere in the city get a full shortlist to compare", () => {
  for (const a of NEIGHBORHOODS) {
    const spots = shortlist([{ from: a.id, mode: "subway" }, { from: "midtown", mode: "subway-bus" }]);
    assert.equal(new Set(spots).size, SPOTS_CHECKED, a.name);
  }
});

test("a long drive in from Queens doesn't hide the Manhattan spots", () => {
  // Real Google times on 2026-12-31 picked the West Village, which the first estimates left out.
  const group: Traveler[] = [{ from: "forest-hills", mode: "car" }, { from: "harlem", mode: "subway" }, { from: "hoboken", mode: "subway-bus" }];
  assert.ok(shortlist(group).includes("west-village"), shortlist(group).join(", "));
});

test("friends in the same part of the city aren't sent to Manhattan", () => {
  const borough = (...from: string[]) =>
    getNeighborhood(findMidpoint(from.map((f) => ({ from: f, mode: "subway" as const })))!.spot).borough;
  assert.equal(borough("flushing", "bayside"), "Queens");
  assert.equal(borough("canarsie", "bushwick"), "Brooklyn");
  assert.equal(borough("journal-square", "hoboken"), "New Jersey");
  assert.equal(borough("tottenville", "new-dorp"), "Staten Island");
});

test("people who can't walk to each other have no spot, instead of a wrong one", () => {
  const people: Traveler[] = [{ from: "jersey-city", mode: "walk" }, { from: "soho", mode: "walk" }];
  assert.deepEqual(shortlist(people), []);
  assert.equal(findMidpoint(people), null);
  // If one of them takes the train, they meet where the other can walk.
  const spot = findMidpoint([people[0], { from: "soho", mode: "subway" }])?.spot;
  assert.equal(spot, "jersey-city");
});

test("every neighborhood has its own id and name, and can be found by typing it", () => {
  assert.equal(new Set(NEIGHBORHOODS.map((n) => n.id)).size, NEIGHBORHOODS.length);
  assert.equal(new Set(NEIGHBORHOODS.map((n) => n.name)).size, NEIGHBORHOODS.length);
  for (const n of NEIGHBORHOODS) assert.ok(searchNeighborhoods(n.name).includes(n), n.name);
});

test("search forgives capitals, punctuation and other names", () => {
  const first = (typed: string) => searchNeighborhoods(typed)[0]?.name;
  assert.equal(first("bush"), "Bushwick");
  assert.equal(first("hells kitchen"), "Hell's Kitchen");
  assert.equal(first("bedford-stuy"), "Bed-Stuy");
  assert.equal(first("financial"), "FiDi");
  assert.equal(first("st george"), "St. George");
  assert.ok(searchNeighborhoods("jersey city", 20).some((n) => n.name === "Journal Square"));
  assert.deepEqual(searchNeighborhoods("  "), []);
  assert.deepEqual(searchNeighborhoods("zzz"), []);
});

test("Google Maps links name the midpoint and never where someone starts", () => {
  for (const n of MEETING_SPOTS) {
    for (const s of SEARCHES) assert.ok(new URL(searchLink(n.id, s.what)).searchParams.get("query")?.includes(n.name));
    const route = new URL(routeLink(n.id, "subway"));
    assert.equal(route.searchParams.get("travelmode"), "transit");
    assert.equal(route.searchParams.has("origin"), false);
  }
});
