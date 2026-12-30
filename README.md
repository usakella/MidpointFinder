# MidpointFinder

A website that finds a fair place for a group of friends to meet in New York City.

This is the first slice: the whole flow in one browser, using sample data. Share links don't work for other people yet.

- [SPEC.md](SPEC.md): what we're building
- [DECISIONS.md](DECISIONS.md): the main technical choices and their tradeoffs

## Run it on your computer

You need Node.js 22.18 or newer.

```
npm install
npm run dev
```

Then open http://localhost:3000.

`npm test` checks the fairness rule, the monthly limit and the sample data.

`npm run eval` scores the fairness rule and sample travel times against real people's answers. See [evals/RESULTS.md](evals/RESULTS.md).

## Settings for real travel times

These go in Vercel under Settings, then Environment Variables. Never put them in the code.

| Name | What it is |
|---|---|
| `GOOGLE_MAPS_API_KEY` | Google key, restricted to the Routes API |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added by the Upstash Redis integration. Holds the monthly counter |
| `LIVE_TRAVEL_TIMES` | Set to `on` to use Google in the app. Anything else uses sample data |

`/trial` compares Google's times with the sample guesses. It is hidden on the public site.
