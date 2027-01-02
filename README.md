# MidpointFinder

A website that finds a fair place for a group of friends to meet in New York City, Jersey City and Hoboken.

Friends join from a shared link, and the app picks the fairest neighborhood using Google Maps travel times.

- [SPEC.md](SPEC.md): what we're building
- [GLOSSARY.md](GLOSSARY.md): what our terms mean, such as shortlist and lookup
- [DECISIONS.md](DECISIONS.md): what we chose for each version, and the tradeoffs

## Run it on your computer

You need Node.js 22.18 or newer.

```
npm install
npm run dev
```

Then open http://localhost:3000. Without the settings below, it uses rough made-up travel times and keeps events in memory.

`npm test` checks the fairness rule, joining, privacy, deletion, the monthly limit and the sample data.

`npm run eval` scores the fairness rule and rough travel estimates against real people's answers. See [evals/RESULTS.md](evals/RESULTS.md).

## Settings for real travel times

These go in Vercel under Settings, then Environment Variables. Never put them in the code.

| Name | What it is |
|---|---|
| `GOOGLE_MAPS_API_KEY` | Google key, restricted to the Routes API and Maps Experience agent tools (formerly Maps Grounding Lite API) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added by the Upstash Redis integration. Holds events, daily counts and the monthly limit |
| `ANTHROPIC_API_KEY` | Claude key, for group ideas. Without it, people get the three Google Maps buttons |
| `AI_MODEL` | Optional. `claude-opus-5-6` if empty. Also works with `claude-sonnet-5-6` and `claude-haiku-5-5` |
| `LIVE_TRAVEL_TIMES` | Set to `on` to use Google in the app. Anything else uses sample data |

`/trial` shows which trains and buses Google uses, where friends who start close together would meet, and whether checking 16 spots misses a better one. It is hidden on the public site.

## See how it's doing

In the Upstash command line, for the month you want:

```
HGETALL stats:2027-01
```

Use `stats-test:2027-01` for the private test link.

To see AI spending this month, in millionths of a dollar: `GET ai-spend:2027-01`. So 1500000 is $1.50.

For daily and weekly tables, create a file called `.env.local` in this folder with the two values below. It is never sent to GitHub. Then run `npm run stats`, or `npm run stats -- test` for the test link.

```
KV_REST_API_URL=
KV_REST_API_READ_ONLY_TOKEN=
```

The neighborhood list in `lib/starting-areas.json` comes from the NYC Department of City Planning, shared by NYU. We added Nolita, Hoboken and the Jersey City areas.
