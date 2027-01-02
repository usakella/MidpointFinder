/**
 * Scores the fairness rule and the rough travel estimates against real people's answers.
 * Run with: npm run eval. Writes evals/RESULTS.md.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { SETTINGS, pickFairest, score, type Option } from "../lib/fairness.ts";
import { MODE_LABELS } from "../lib/format.ts";
import { CLOSE_MILES, SPOTS_CHECKED, candidates, findMidpoint, isOnTheWay, sampleTrips, shortlist, type Traveler } from "../lib/midpoint.ts";
import { MEETING_SPOTS, NEIGHBORHOODS, getNeighborhood } from "../lib/neighborhoods.ts";
import { MODES, getTrip, milesBetween, type Trip } from "../lib/travel.ts";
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
 * Groups who start close together, all by subway. `said` is the person's answer, given before seeing the app's.
 * `accept` is the spots on our list that match it, or null for no opinion. `google` is the spot that won with
 * Google's real times on the private check page. Only the name is kept, because the times can't be saved.
 */
type CloseGroup = { id: string; from: string[]; accept: string[] | null; said: string; google: string | null; why: string };
const closeGroups: CloseGroup[] = JSON.parse(readFileSync(new URL("./close-groups.json", import.meta.url), "utf8"));
const estimated = (c: CloseGroup) => findMidpoint(c.from.map((from) => ({ from, mode: "subway" })))!.spot;

function closeGroupRow(c: CloseGroup): string {
  const show = (spot: string | null) =>
    !spot ? "Not checked yet" : `${getNeighborhood(spot).name}${!c.accept ? "" : c.accept.includes(spot) ? " (agree)" : " (**disagree**)"}`;
  return `| ${c.id} | ${c.from.map((f) => getNeighborhood(f).name).join(" + ")} | ${c.said} | ${show(c.google)} | ${show(estimated(c))} |`;
}

function closeGroupScore(spot: (c: CloseGroup) => string | null): string {
  // C1 led to the rule, so it can't test it.
  const judged = closeGroups.filter((c) => c.id !== "C1" && c.accept && spot(c));
  return `${judged.filter((c) => c.accept!.includes(spot(c)!)).length} of ${judged.length}`;
}

/** Made-up close groups: how often is everyone sent out of their way, before and after the common sense rule? */
function outOfTheWay(error: number, groups = 2000) {
  let seed = 7;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const any = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const usual = MEETING_SPOTS.map((s) => s.id as string);
  const count = { before: 0, after: 0, shorter: 0, longer: 0, most: 0 };
  for (let g = 0; g < groups; ) {
    const first = any(NEIGHBORHOODS);
    const near = NEIGHBORHOODS.filter((n) => milesBetween(n, first) <= CLOSE_MILES);
    const people: Traveler[] = [first, ...Array.from({ length: 1 + Math.floor(random() * 4) }, () => any(near))].map((n) => ({ from: n.id, mode: "subway" }));
    const starts = people.map((p) => getNeighborhood(p.from));
    const apart = Math.max(...starts.flatMap((a) => starts.map((b) => milesBetween(a, b))));
    if (apart === 0 || apart > CLOSE_MILES) continue;
    g++;
    const all = candidates(people);
    const real = sampleTrips(people, all).map((row, i) =>
      row.map((t, j) => (t && all[j] !== people[i].from ? { ...t, minutes: Math.max(3, Math.round(t.minutes * (1 + error * (random() * 2 - 1)))) } : t)),
    );
    const pick = (spots: string[]) => spots.map((spot) => all.indexOf(spot));
    // Before: only the usual spots, and only the fairness rule.
    const old = pickFairest(
      pick(usual).map((i) => ({ spot: all[i], trips: real.map((row) => row[i]) }))
        .filter((o): o is Option<string> => (o.trips as (Trip | null)[]).every(Boolean)),
    );
    const short = shortlist(people);
    const now = findMidpoint(people, short, real.map((row) => pick(short).map((i) => row[i])))!;
    if (!isOnTheWay(people, old.spot)) count.before++;
    if (!isOnTheWay(people, now.spot)) count.after++;
    if (now.longest < old.longest) count.shorter++;
    if (now.longest > old.longest) count.longer++;
    count.most = Math.max(count.most, now.longest - old.longest);
  }
  const percent = (n: number) => `${((100 * n) / groups).toFixed(1)}%`;
  return [percent(count.before), percent(count.after), percent(count.shorter), percent(count.longer), `${count.most} min`];
}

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
  const transit = MODES.filter((m) => m !== "walk");
  const extra: number[] = [];
  for (let g = 0; g < groups; g++) {
    const people: Traveler[] = Array.from({ length: 2 + Math.floor(random() * 4) }, () => ({ from: any(NEIGHBORHOODS).id, mode: any(transit) }));
    const all = candidates(people);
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
  "## Do close groups get a sensible spot?",
  "",
  "Everyone takes the subway. Google's times decide in the real app, so that column matters most. The estimates show what the app would pick without Google.",
  "",
  "| Case | Group | Person said | App with Google | App with estimates |",
  "|---|---|---|---|---|",
  ...closeGroups.map(closeGroupRow),
  "",
  `Leaving out C1, which led to this rule, and C10: with Google ${closeGroupScore((c) => c.google)}, with estimates ${closeGroupScore(estimated)}.`,
  "",
  `A simulation with 2,000 made-up groups of 2 to 5 who all start within ${CLOSE_MILES} miles of each other, checking ${SPOTS_CHECKED} spots. "Out of the way" means someone travels farther than the group is from each other. "Before" is the fairness rule alone, with only the ${MEETING_SPOTS.length} usual spots.`,
  "",
  "| Times off by | Out of the way, before | Out of the way, now | Longest trip got shorter | Got longer | Most added |",
  "|---|---|---|---|---|---|",
  ...[0.25, 0.4].map((error) => `| ${error * 100}% | ${outOfTheWay(error).join(" | ")} |`),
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
  ...[12, 15, 16].flatMap((size) =>
    [0.25, 0.4].map((error) => `| ${size} | ${Math.floor(4950 / size)} | ${error * 100}% | ${shortlistMisses(size, error).join(" | ")} |`),
  ),
  "",
];

writeFileSync(new URL("./RESULTS.md", import.meta.url), lines.join("\n"));
console.log(lines.join("\n"));
