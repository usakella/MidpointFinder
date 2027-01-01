/**
 * Scores the fairness rule and the rough travel estimates against real people's answers.
 * Run with: npm run eval. Writes evals/RESULTS.md.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { SETTINGS, pickFairest, score, type Option } from "../lib/fairness.ts";
import { MODE_LABELS } from "../lib/format.ts";
import { findMidpoint, shortlist, type Traveler } from "../lib/midpoint.ts";
import { MEETING_SPOTS, NEIGHBORHOODS, getNeighborhood } from "../lib/neighborhoods.ts";
import { MODES, getTrip } from "../lib/travel.ts";
import { TRIAL_TRIPS, expectedRange, missBy } from "../lib/trial.ts";

type Spot = "A" | "B";
type Case = { id: string; set: "round 1" | "round 2" | "round 3"; a: number[]; b: number[]; pick: Spot | "either"; why: string };
type Rule = { name: string; pick: (options: Option<Spot>[]) => Spot };

const cases: Case[] = JSON.parse(readFileSync(new URL("./rule-cases.json", import.meta.url), "utf8"));

/** The app's first rule: always take the most even spot within the allowance. */
const firstRule = (allowance: number) => (options: Option<Spot>[]) =>
  pickFairest(options, { fineGap: 0, allowance, majorityFrom: Infinity }).spot;

/** Shortest longest trip, then lowest total. */
const fastest = (options: Option<Spot>[]) =>
  options.reduce((x, y) => {
    const [a, b] = [score(x), score(y)];
    return b.longest < a.longest || (b.longest === a.longest && b.totalMinutes < a.totalMinutes) ? y : x;
  });

/** Start with the lowest total. Shorten the longest trip only if nobody travels over 15 minutes more. */
const fifteenMoreAtMost = (options: Option<Spot>[]) => {
  const start = options.reduce((x, y) => (score(y).totalMinutes < score(x).totalMinutes ? y : x));
  return fastest(options.filter((o) => o.trips.every((t, i) => t.minutes <= start.trips[i].minutes + 15))).spot;
};

const RULES: Rule[] = [
  { name: "**App rule**", pick: (options) => pickFairest(options).spot },
  {
    name: "App rule without the majority check",
    pick: (options) => pickFairest(options, { ...SETTINGS, majorityFrom: Infinity }).spot,
  },
  ...[5, 4, 3].map((m) => ({ name: `First rule, ${m} min allowance`, pick: firstRule(m) })),
  { name: "Shortest longest trip only", pick: (options) => fastest(options).spot },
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
const round3 = cases.filter((c) => c.set === "round 3");
const current = RULES[0];

/**
 * Would checking more spots change the winner? Real times differ from our estimates,
 * so pretend each trip is up to `error` longer or shorter, and compare the shortlist
 * with all the spots. On top of that, all of a person's trips out of their own
 * borough are off by the same amount, because real mistakes lean one way: our first car estimates were too slow for
 * every trip into Manhattan, and that hid the best spot from a real group. Seeded, so every run gives the same numbers.
 */
function shortlistMisses(size: number, error: number, groups = 2000) {
  let seed = 7;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const any = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const all = MEETING_SPOTS.map((s) => s.id);
  const transit = MODES.filter((m) => m !== "walk");
  const extra: number[] = [];
  for (let g = 0; g < groups; g++) {
    const people: Traveler[] = Array.from({ length: 2 + Math.floor(random() * 4) }, () => ({ from: any(NEIGHBORHOODS).id, mode: any(transit) }));
    const real = people.map((p) => {
      const leaving = (random() * 2 - 1) * error;
      const home = getNeighborhood(p.from).borough;
      return all.map((spot) => {
        const trip = getTrip(p.from, spot, p.mode)!;
        const shared = getNeighborhood(spot).borough === home ? 0 : leaving;
        return { ...trip, minutes: Math.round(trip.minutes * (1 + shared + (random() - 0.5) * error)) };
      });
    });
    const short = shortlist(people, size);
    const best = findMidpoint(people, all, real)!;
    const picked = findMidpoint(people, short, real.map((row) => short.map((spot) => row[all.indexOf(spot)])))!;
    extra.push(picked.spot === best.spot ? 0 : Math.max(0, picked.longest - best.longest));
  }
  const percent = (n: number) => `${Math.round((100 * n) / groups)}%`;
  return [percent(extra.filter((m) => m <= 0).length), percent(extra.filter((m) => m > 5).length)];
}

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
  "| Rule | Round 1 | Round 2 | Round 3 | Disagrees on |",
  "|---|---|---|---|---|",
  ...RULES.map(
    (r) =>
      `| ${r.name} | ${tally(r, round1)} | ${tally(r, round2)} | ${tally(r, round3)} | ${cases.filter((c) => !agrees(r, c)).map((c) => c.id).join(", ") || "-"} |`,
  ),
  "",
  "The app rule was written after rounds 1 and 2, and before round 3. Round 3 is its only fair test so far.",
  "Every answer comes from one person.",
  "",
  "## Are our rough estimates right?",
  "",
  "Estimates only choose which spots to ask Google about. Google's times decide the winner.",
  "",
  "| Trip | Way | Expected | Estimate | Result |",
  "|---|---|---|---|---|",
  ...TRIAL_TRIPS.map((t) => {
    const { minutes } = getTrip(t.from, t.to, t.mode)!;
    const [low, high] = expectedRange(t.expected);
    const miss = missBy(minutes, t.expected);
    const result = miss === 0 ? "OK" : `**${Math.abs(miss)} min too ${miss > 0 ? "long" : "short"}**`;
    return `| ${getNeighborhood(t.from).name} to ${getNeighborhood(t.to).name} | ${MODE_LABELS[t.mode]} | ${low} to ${high} | ${minutes} | ${result} |`;
  }),
  "",
  `${TRIAL_TRIPS.filter((t) => missBy(getTrip(t.from, t.to, t.mode)!.minutes, t.expected) === 0).length} of ${TRIAL_TRIPS.length} trips fit.`,
  "",
  "## Does checking only some of the spots miss a better one?",
  "",
  "A simulation with 2,000 made-up groups of 2 to 5. It assumes each person's trips out of their borough are all too fast or too slow by up to 25% or 40%, with smaller random errors on top. It is not proof. The private check page compares real Google times.",
  "",
  "| Spots checked | People a month | Times off by | Longest trip no longer | Over 5 min longer |",
  "|---|---|---|---|---|",
  ...[8, 12, 15].flatMap((size) =>
    [0.25, 0.4].map((error) => `| ${size} | ${Math.floor(4950 / size)} | ${error * 100}% | ${shortlistMisses(size, error).join(" | ")} |`),
  ),
  "",
];

writeFileSync(new URL("./RESULTS.md", import.meta.url), lines.join("\n"));
console.log(lines.join("\n"));
