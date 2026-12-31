/**
 * Scores the fairness rule and the sample travel times against real people's answers.
 * Run with: npm run eval. Writes evals/RESULTS.md.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CLOSE_ENOUGH_MINUTES, pickFairest, score, type Option } from "../lib/fairness.ts";
import { MODE_LABELS } from "../lib/format.ts";
import { getNeighborhood } from "../lib/neighborhoods.ts";
import { getTrip } from "../lib/travel.ts";
import { TRIAL_TRIPS, expectedRange, missBy } from "../lib/trial.ts";

type Spot = "A" | "B";
type Case = { id: string; set: "round 1" | "round 2"; a: number[]; b: number[]; pick: Spot | "either"; why: string };
type Rule = { name: string; pick: (options: Option<Spot>[]) => Spot };

const cases: Case[] = JSON.parse(readFileSync(new URL("./rule-cases.json", import.meta.url), "utf8"));

const withAllowance = (minutes: number) => (options: Option<Spot>[]) => pickFairest(options, minutes).spot;

/** Shortest longest trip, then lowest total. */
const fastest = (options: Option<Spot>[]) =>
  options.reduce((x, y) => {
    const [a, b] = [score(x), score(y)];
    return b.longest < a.longest || (b.longest === a.longest && b.totalMinutes < a.totalMinutes) ? y : x;
  });

/**
 * PROPOSED, not used by the app. Start with the fastest spot. Only trade speed for
 * evenness when its gap is 15 minutes or more, and only for up to 4 extra minutes.
 * With a majority check, groups of 5 or more don't move if that slows most people down.
 */
const balanced = (majorityCheck: boolean) => (options: Option<Spot>[]) => {
  const start = fastest(options);
  if (score(start).gap < 15) return start.spot;
  const allowed = options.filter((o) => {
    const slower = o.trips.filter((t, i) => t.minutes > start.trips[i].minutes).length;
    return o === start || !majorityCheck || o.trips.length < 5 || slower <= o.trips.length / 2;
  });
  return pickFairest(allowed, 4).spot;
};

/** Start with the lowest total. Shorten the longest trip only if nobody travels over 15 minutes more. */
const fifteenMoreAtMost = (options: Option<Spot>[]) => {
  const start = options.reduce((x, y) => (score(y).totalMinutes < score(x).totalMinutes ? y : x));
  return fastest(options.filter((o) => o.trips.every((t, i) => t.minutes <= start.trips[i].minutes + 15))).spot;
};

const RULES: Rule[] = [
  { name: `Current rule (${CLOSE_ENOUGH_MINUTES} min allowance)`, pick: withAllowance(CLOSE_ENOUGH_MINUTES) },
  ...[4, 3, 2, 0]
    .filter((m) => m !== CLOSE_ENOUGH_MINUTES)
    .map((m) => ({ name: m ? `${m} min allowance` : "No allowance (shortest longest trip only)", pick: withAllowance(m) })),
  {
    name: "5 min allowance, but never slower for everyone",
    pick: (options) => {
      const best = options.reduce((x, y) => (score(y).longest < score(x).longest ? y : x));
      const fair = options.filter(
        (o) => o === best || !o.trips.every((t, i) => t.minutes > best.trips[i].minutes),
      );
      return pickFairest(fair, 5).spot;
    },
  },
  { name: "Proposed: only even things out when the gap is 15 min or more", pick: balanced(false) },
  { name: "Proposed, plus a majority check for groups of 5 or more", pick: balanced(true) },
  { name: "Nobody travels more than 15 min extra", pick: fifteenMoreAtMost },
  {
    name: "Lowest total time",
    pick: (options) => options.reduce((x, y) => (score(y).totalMinutes < score(x).totalMinutes ? y : x)).spot,
  },
];

const toOption = (spot: Spot, minutes: number[]): Option<Spot> => ({
  spot,
  trips: minutes.map((m) => ({ minutes: m, miles: 0 })),
});
const answer = (rule: Rule, c: Case) => rule.pick([toOption("A", c.a), toOption("B", c.b)]);
const agrees = (rule: Rule, c: Case) => c.pick === "either" || answer(rule, c) === c.pick;
const tally = (rule: Rule, set: Case[]) =>
  set.length ? `${set.filter((c) => agrees(rule, c)).length} of ${set.length}` : "none yet";

const round1 = cases.filter((c) => c.set === "round 1");
const round2 = cases.filter((c) => c.set === "round 2");
const current = RULES[0];

const lines = [
  "# Eval results",
  "",
  "Made by `npm run eval`. Don't edit this file by hand.",
  "",
  "## Is the rule fair?",
  "",
  "| Case | Spot A | Spot B | Person picked | App picks | Result |",
  "|---|---|---|---|---|---|",
  ...cases.map(
    (c) =>
      `| ${c.id} | ${c.a.join(", ")} | ${c.b.join(", ")} | ${c.pick} | ${answer(current, c)} | ${agrees(current, c) ? "Agree" : "**Disagree**"} |`,
  ),
  "",
  "## Would another rule do better?",
  "",
  "| Rule | Round 1 | Round 2 | Disagrees on |",
  "|---|---|---|---|",
  ...RULES.map(
    (r) =>
      `| ${r.name} | ${tally(r, round1)} | ${tally(r, round2)} | ${cases.filter((c) => !agrees(r, c)).map((c) => c.id).join(", ") || "-"} |`,
  ),
  "",
  "Round 2 was held back when the 3 minute allowance was suggested, so it was a fair test of that idea.",
  "The proposed rules were written after seeing both rounds, so they still need new cases to test them.",
  "",
  "## Are the sample travel times right?",
  "",
  "| Trip | Way | Expected | Sample | Result |",
  "|---|---|---|---|---|",
  ...TRIAL_TRIPS.map((t) => {
    const { minutes } = getTrip(t.from, t.to, t.mode);
    const [low, high] = expectedRange(t.expected);
    const miss = missBy(minutes, t.expected);
    const result = miss === 0 ? "OK" : `**${Math.abs(miss)} min too ${miss > 0 ? "long" : "short"}**`;
    return `| ${getNeighborhood(t.from).name} to ${getNeighborhood(t.to).name} | ${MODE_LABELS[t.mode]} | ${low} to ${high} | ${minutes} | ${result} |`;
  }),
  "",
  `${TRIAL_TRIPS.filter((t) => missBy(getTrip(t.from, t.to, t.mode).minutes, t.expected) === 0).length} of ${TRIAL_TRIPS.length} trips fit.`,
  "",
];

writeFileSync(new URL("./RESULTS.md", import.meta.url), lines.join("\n"));
console.log(lines.join("\n"));
