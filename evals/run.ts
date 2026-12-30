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
type Case = { id: string; set: "tuning" | "held back"; a: number[]; b: number[]; pick: Spot | "either"; why: string };
type Rule = { name: string; pick: (options: Option<Spot>[]) => Spot };

const cases: Case[] = JSON.parse(readFileSync(new URL("./rule-cases.json", import.meta.url), "utf8"));

const withAllowance = (minutes: number) => (options: Option<Spot>[]) => pickFairest(options, minutes).spot;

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

const tuning = cases.filter((c) => c.set === "tuning");
const heldBack = cases.filter((c) => c.set === "held back");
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
  "| Rule | Tuning cases | Held-back cases | Disagrees on |",
  "|---|---|---|---|",
  ...RULES.map(
    (r) =>
      `| ${r.name} | ${tally(r, tuning)} | ${tally(r, heldBack)} | ${cases.filter((c) => !agrees(r, c)).map((c) => c.id).join(", ") || "-"} |`,
  ),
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
