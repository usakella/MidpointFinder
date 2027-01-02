# Glossary

What our terms mean, in plain words. The choices behind them are in [DECISIONS.md](DECISIONS.md).

## The short version

1. We make **rough estimates** of everyone's trip to all the **meeting spots**.
2. The 16 that look best become the **shortlist**.
3. Google gives us real times to those 16. Each trip it works out is a **lookup**.
4. The **fairness rule** picks a winner.
5. The **common sense rule** checks that the winner isn't out of everyone's way.

## Places

- **Starting place:** where someone is coming from. There are 319 to choose from.
- **Meeting spot:** a neighborhood we'd send a group to. There are 34. You can start from any of them too.
- **Close group:** a group where everyone starts within 2 miles of each other. They can also meet in their own neighborhoods and the ones around them, even if those aren't meeting spots.
- **Midpoint:** the spot that wins. It's the fairest by travel time, not the middle of the map.

## Finding the midpoint

- **Rough estimate:** our own guess at a trip's time, from the distance and the way of travelling. It's free, but less accurate than Google, so it's only used to make the shortlist.
- **Shortlist:** the 16 spots we ask Google about for one group.
  - **Why we have it:** Google's free limit is small. Checking all 34 spots would cut the number of groups we can help by more than half.
  - **How it's made:** estimate everyone's trip to every spot. Find each spot's longest trip. Keep the 16 spots where that longest trip is shortest. If two spots tie, the lower total time goes first.
  - **Example:** two friends start in Bushwick and Flushing. Bay Ridge is a long trip for both, so it's left out. Places between them stay in.
  - **For a close group:** up to 11 of the 16 are nearby. The rest are the best spots farther away.
  - **The risk:** if an estimate is far off, the best spot can be left out.
- **Longest trip:** the time of whoever travels longest to a spot. The fairness rule looks at this first.
- **Gap:** the longest trip minus the shortest. Trips of 10 and 25 minutes have a gap of 15.
- **Fairness rule:** pick the spot with the shortest longest trip. If its gap is 15 minutes or more, switch to the most even spot that adds no more than 4 minutes to the longest trip. In groups of 5 or more, don't switch if that slows down most people.
- **Common sense rule:** nobody should travel farther than the distance between the two people who start farthest apart. A spot that breaks this only wins if the sensible one is more than 5 minutes slower, or much less even.
- **Bus tip:** a note for someone who picked Subway, when the bus would save them 5 minutes or more. It never changes the midpoint.

## Google and the limits

- **API call:** one message from our app to Google. Like one delivery order.
- **Lookup:** one trip Google works out, from one start to one place. Like one item in that order. One call can hold many lookups, and Google counts the lookups.
- **Monthly limit:** we stop at 4,950 lookups a month, just inside Google's free 5,000. The public site and the private links share it.

## Ideas for what to do

- **Answer:** what someone taps and types under "What are you up for?"
- **List:** the one to three places the AI suggests. Each group gets up to five lists.
- **Backup buttons:** the three Google Maps buttons people see when the AI isn't set up, fails or reaches its limit.

## Testing

- **Automated test:** checks that the code does what we said it should.
- **Eval:** checks whether the answer is any good, by comparing it with what a person would choose.
- **Held-back case:** an eval example we don't look at while changing a rule, so it's a fair test afterward.
- **Simulation:** thousands of made-up groups run through our own rules. It's good for comparing options, but it isn't proof.
- **Check page:** the private `/trial` page that runs our checks with real Google times.

## Versions

- **Public site:** midpointfinder.vercel.app, which friends use.
- **Private link:** a test copy of a new version. You need to be signed in to Vercel to open it.
- **Branch:** a separate copy of the code for one piece of work, such as `group-ideas`. Each branch has its own private link.
- **Deploy:** put a version online. Changes to keys only take effect after the next deploy.
