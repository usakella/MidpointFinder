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

`npm test` checks the fairness rule and the sample data.
