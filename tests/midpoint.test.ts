import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFairest, score } from "../lib/fairness.ts";
import { explain, findMidpoint, type Traveler } from "../lib/midpoint.ts";
import { NEIGHBORHOODS } from "../lib/neighborhoods.ts";
import { getPlaces, ACTIVITIES } from "../lib/places.ts";
import { getTrip, type Mode } from "../lib/travel.ts";

const MODES: Mode[] = ["subway", "car", "walk"];
const option = (spot: string, minutes: number[], miles = minutes) => ({
  spot,
  trips: minutes.map((m, i) => ({ minutes: m, miles: miles[i] })),
});

test("the shortest longest trip wins when nothing else is close", () => {
  const w = pickFairest([option("A", [10, 40]), option("B", [22, 25]), option("C", [31, 31])], "time");
  assert.equal(w.spot, "B");
  assert.equal(w.decidedBy, "longest");
});

test("within 5 minutes, the most even trips win, and exactly 5 counts", () => {
  const w = pickFairest([option("A", [10, 30]), option("B", [34, 35])], "time");
  assert.equal(w.spot, "B");
  assert.equal(w.decidedBy, "gap");
});

test("6 minutes over is too far, however even the trips are", () => {
  assert.equal(pickFairest([option("A", [10, 30]), option("B", [36, 36])], "time").spot, "A");
});

test("a tie on evenness goes to the lowest total distance", () => {
  const w = pickFairest([option("A", [20, 25], [5, 5]), option("B", [21, 26], [3, 4])], "time");
  assert.equal(w.spot, "B");
  assert.equal(w.decidedBy, "total-distance");
});

test("distance only uses miles, ignores minutes, and allows exactly half a mile", () => {
  const near = option("A", [90, 90], [1, 2.1]);
  const even = option("B", [10, 60], [2.5, 2.6]);
  const far = option("C", [5, 5], [2.7, 2.7]);
  assert.equal(pickFairest([near, even, far], "distance").spot, "B");
});

test("one person is not a group", () => {
  assert.throws(() => pickFairest([option("A", [10])], "time"));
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
  for (const metric of ["time", "distance"] as const)
    for (const a of NEIGHBORHOODS)
      for (const b of NEIGHBORHOODS)
        for (const mode of MODES) {
          const people: Traveler[] = [{ from: a.id, mode }, { from: b.id, mode: "subway" }];
          const w = findMidpoint(people, metric);
          const all = NEIGHBORHOODS.map((n) =>
            score({ spot: n.id, trips: people.map((p) => getTrip(p.from, n.id, p.mode)) }, metric),
          );
          const limit = Math.min(...all.map((s) => s.longest)) + (metric === "time" ? 5 : 0.5) + 1e-9;
          assert.ok(w.longest <= limit);
          for (const s of all.filter((x) => x.longest <= limit)) assert.ok(w.gap <= s.gap + 1e-9);
          assert.equal(explain(w, metric).match(/\.(\s|$)/g)?.length, 1);
        }
});

test("every spot has 6 places for every activity", () => {
  for (const n of NEIGHBORHOODS)
    for (const a of ACTIVITIES) {
      const places = getPlaces(n.id, a.id);
      assert.equal(places.length, 6);
      assert.equal(new Set(places.map((p) => p.name)).size, 6);
    }
});
