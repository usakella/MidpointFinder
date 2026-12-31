/**
 * Prints daily and weekly counts. Run with: npm run stats
 * Add "test" for the private test link: npm run stats -- test
 * Reads KV_REST_API_URL and KV_REST_API_READ_ONLY_TOKEN from .env.local.
 */
import { monthKey, MONTHLY_LOOKUPS } from "../lib/allowance.ts";
import { toNewYork } from "../lib/new-york-time.ts";

const url = process.env.KV_REST_API_URL;
const token = process.env.KV_REST_API_READ_ONLY_TOKEN;
if (!url || !token) {
  console.error("Add KV_REST_API_URL and KV_REST_API_READ_ONLY_TOKEN to .env.local first. See README.md.");
  process.exit(1);
}

async function read(...parts: string[]): Promise<unknown> {
  const response = await fetch(url!, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(parts),
  });
  const body = (await response.json()) as { result?: unknown; error?: string };
  if (body.error || !response.ok) throw new Error(`The database said: ${body.error ?? response.status}`);
  return body.result;
}

const prefix = process.argv.includes("test") ? "stats-test" : "stats";
const today = toNewYork(new Date()).slice(0, 10);
const daysAgo = (n: number) => new Date(Date.parse(`${today}T12:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const days = Array.from({ length: 28 }, (_, i) => daysAgo(i));

const counts = new Map<string, Record<string, number>>();
for (const month of new Set(days.map((d) => d.slice(0, 7)))) {
  const flat = (await read("HGETALL", `${prefix}:${month}`)) as string[];
  for (let i = 0; i < flat.length; i += 2) {
    const day = `${month}-${flat[i].slice(0, 2)}`;
    counts.set(day, { ...counts.get(day), [flat[i].slice(3)]: Number(flat[i + 1]) });
  }
}

const used = Number((await read("GET", monthKey(new Date()))) ?? 0);
console.log(`\n${prefix === "stats" ? "Public site" : "Private test link"}, New York days`);
console.log("\nLast 7 days");
console.table(Object.fromEntries(days.slice(0, 7).map((d) => [d, counts.get(d) ?? {}])));

console.log("Last 4 weeks");
const weeks: Record<string, Record<string, number>> = {};
for (let w = 0; w < 4; w++) {
  const week = days.slice(w * 7, w * 7 + 7);
  const total: Record<string, number> = {};
  for (const d of week) for (const [k, v] of Object.entries(counts.get(d) ?? {})) total[k] = (total[k] ?? 0) + v;
  weeks[`${week[6]} to ${week[0]}`] = total;
}
console.table(weeks);
console.log(`Google lookups this month: ${used} of ${MONTHLY_LOOKUPS}, test and public together\n`);
