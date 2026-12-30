import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultMeetingTime, formatMeetingTime, fromNewYork } from "../lib/new-york-time.ts";

test("7 pm means 7 pm in New York, in winter and summer", () => {
  assert.equal(fromNewYork("2027-01-08T19:00").toISOString(), "2027-01-09T00:00:00.000Z");
  assert.equal(fromNewYork("2027-07-08T19:00").toISOString(), "2027-07-08T23:00:00.000Z");
});

test("the suggested time is tonight, or tomorrow once it's too late", () => {
  assert.equal(defaultMeetingTime(new Date("2027-01-31T15:00:00Z")), "2027-01-31T19:00");
  assert.equal(defaultMeetingTime(new Date("2027-01-31T23:30:00Z")), "2027-02-01T19:00");
});

test("times read naturally", () => {
  assert.equal(formatMeetingTime("2027-01-08T19:00").replace(/\s/g, " "), "Fri, Jan 8 at 7:00 PM");
});
