# Decisions

What we chose for each version of Midpoint Finder, why, and what we gave up. Older choices stay here after they change, so the reasons aren't lost. Terms like shortlist and lookup are explained in [GLOSSARY.md](GLOSSARY.md).

## How the app got here

| Date | Version | What changed | Where it is now |
|---|---|---|---|
| 2026-12-29 | First slice | Sample data in one browser tab, to test the flow and the fairness rule (1 to 10) | Replaced |
| 2026-12-30 | Time, not distance | Compare trips by time only, with a new fairness rule tested on 18 cases (3, 11, 15) | Public |
| 2026-12-30 | Real travel times | Google Maps, with a monthly stop so it stays free (12 to 14, 16) | Public |
| 2026-12-31 | Real groups | Share links, optional locations, automatic deletion, daily counts (18 to 22, 31 to 35) | Public |
| 2026-12-31 | Feedback details | Save some context with each fairness answer (23) | Parked on `feedback-details` |
| 2026-12-31 | Wider area | Start anywhere in the city, PATH and buses (24 to 26) | Private link, `wider-area` |
| 2027-01-01 | Group ideas | AI recommendations for the whole group (27 to 29, 36 to 39) | Private link, `group-ideas` |
| 2027-01-01 | Common sense | Friends who start close together meet near each other (30) | Private link, `group-ideas` |

## Ideas we tried or considered, and dropped

| Idea | Why we dropped it | More in |
|---|---|---|
| Compare trips by distance | A mile on foot takes far longer than a mile by train | 11 |
| Always take the most even spot within 5 minutes | It made everyone's trip longer just to be equal. It matched 11 of 18 cases | 3 |
| The same rule with a 3 minute allowance | It matched all 7 cases we had, then 1 of the next 6 | 15 |
| Nobody travels more than 15 minutes extra | It matched 9 of 18 cases | 3 |
| Check the 12 likeliest spots | It missed a much better spot for a real group | 25 |
| One "Public transit" option | Many New Yorkers avoid the bus | 26 |
| A stats page on the site | The database can answer the same questions without a page to protect | 22 |
| A chatbot that one person types into | One person would be speaking for the whole group | 36 |
| Only add Murray Hill for Kips Bay and Midtown | It would fix one pair, and most close groups had the same problem | 30 |

## 1. Build it as one Next.js app in TypeScript

- **Choice:** One Next.js project holds the pages now and can hold the private server code later. TypeScript checks for mismatched data before the site runs.
- **Why:** The next version needs a server, to share an event between phones and to keep and delete exact locations safely. Next.js lets us add that without starting over.
- **Alternatives:** A plain HTML and JavaScript site, which is simpler but has no server. A native phone app, which has better location access but makes friends install something before they can join.
- **What we give up:** More setup and more updates to keep up with than a plain site.
- **What would change our mind:** If people needed background location or push notifications, a native app would make more sense.

## 2. Use a fixed list of meeting spots, not the point in the middle of the map

*Updated 2026-12-31 and 2027-01-01: now 34 spots (decision 24), plus the neighborhoods around a close group (decision 30).*

- **Choice:** Compare a fixed list of named neighborhoods and pick the fairest. The first version had 15, and Union Square made it 16.
- **Why:** The geographic middle of a group can land in the East River or far from a subway. A named neighborhood is somewhere people can actually meet, and we can explain why it won.
- **Alternatives:** The geographic middle, or a grid of hundreds of points across the city.
- **What we give up:** Precision. The best spot might be between two neighborhoods, or in one we left out.
- **What would change our mind:** Pilot groups often saying the pick is close but not quite right, or many people starting outside these neighborhoods. Both happened, and led to decisions 24 and 30.

## 3. Balance speed and fairness, and serve the majority

*Updated 2027-01-01: decision 30 adds a common sense step after this rule.*

- **Choice (updated 2026-12-30):** Start with the spot whose longest trip is shortest. If the gap between the longest and shortest trips is under 15 minutes, pick it. If the gap is bigger, switch to the most even spot that adds no more than 4 minutes to the longest trip. In groups of 5 or more, don't switch if it slows most people down.
- **Why:** People told us a gap under 15 minutes is fine. They only want to trade speed for fairness when one person is clearly worse off, and in a big group they don't want everyone slowed down for one person.
- **What it replaced:** The first rule always took the most even spot within 5 minutes of the best. It could pick trips of 32 and 33 minutes over trips of 20 and 30, which nobody wanted. It matched 11 of 18 example cases. The new rule matches all 18, including 5 it had never seen.
- **Alternatives:** The lowest total time, which can leave one person with a very long trip. A simple 3 minute allowance, which failed on new cases. Never picking a spot that's slower for everyone, which goes against cases where people chose the more even spot anyway.
- **What we give up:** Simplicity. The rule has three cut-offs (15 minutes, 4 minutes, 5 people), and a small change in travel time near a cut-off can change the result.
- **What would change our mind:** Other people's answers. All 18 so far come from one person, and the majority step rests on two cases.

## 4. Use a sample travel table, not live routes

*Replaced by decision 12 on 2026-12-30. Rough estimates now only choose which spots to ask Google about.*

- **Choice:** Write believable subway, car and walking times and distances into the project, labeled as sample data.
- **Why:** It lets us test the flow and the fairness rule with no cost, no keys and repeatable results.
- **Alternatives:** Live routes from a service such as Google Maps, or estimating from straight-line distance alone. Straight lines miss rivers and subway routes.
- **What we give up:** Accuracy. The table knows nothing about traffic, delays or time of day, so nobody should plan a real trip with it.
- **What would change our mind:** Nothing for this slice. Live routes become necessary before real groups use the site.

## 5. Keep the event in one browser tab, with no database

*Replaced by decision 18 on 2026-12-31.*

- **Choice:** Store the sample event in the browser tab. It survives a page refresh and disappears when the tab is closed.
- **Why:** This slice tests whether the flow makes sense, and one person can test that alone.
- **Alternatives:** Add a shared database now, so the link works for real.
- **What we give up:** The share link doesn't work for other people, and switching between organizer and friend views is a simulation. This slice does not prove the privacy design.
- **What would change our mind:** Being ready to test with a real group. At that point we need a database, automatic deletion, and the calculation moved to the server.

## 6. Keep the fairness rule separate from the screens

- **Choice:** Put the rule in its own piece of code with automated tests.
- **Why:** It is the heart of the product, so we should be able to test it without clicking through the site. It can also move to the server later unchanged.
- **Alternatives:** Write it inside the results screen, which is slightly quicker at first.
- **What we give up:** A little extra structure.
- **What would change our mind:** Very little. This is cheap now and expensive to fix later.

## 7. Show rounded trip details to the group

- **Choice:** Show times to the nearest 5 minutes and distances to the nearest half mile. The calculation still uses the unrounded numbers.
- **Why:** Rounded numbers are easier to scan, and they don't suggest a precision that travel estimates don't have.
- **Alternatives:** Show exact numbers.
- **What we give up:** Some precision on screen. Two trips can look equal when they differ by a few minutes.
- **What would change our mind:** Testers not trusting rounded numbers.

## 8. Host it on Vercel

- **Choice:** Vercel builds the site from GitHub. The repository names Next.js as the framework, so the build doesn't depend on a dashboard setting.
- **Why:** Every pushed branch gets its own web address, which is the easiest way to try it on a phone before it reaches `main`.
- **Alternatives:** Netlify or Cloudflare, which can also host Next.js, or running our own server.
- **What we give up:** Some independence. The more Vercel-only features we use, the harder it is to move.
- **What would change our mind:** Cost at higher traffic, or needing something Vercel doesn't support.

## 9. Let friends see each other's neighborhoods

- **Choice:** Everyone in an event can see which neighborhood each person is starting from. Anyone can pick a neighborhood from the list instead of sharing their phone's location.
- **Why:** The group already knows each other, and seeing the starting points makes the result easier to trust. The list gives a choice to anyone who doesn't want to share an exact location.
- **Alternatives:** Hide every starting point, which was the first plan.
- **What we give up:** Some privacy. Someone who joins through a forwarded link would see the neighborhoods too.
- **What would change our mind:** Groups that include people who don't know each other well, or testers hesitating before they join.

## 10. Keep the sample group after a result, for testing only

*Removed on 2026-12-31, when real shared events were added.*

- **Choice:** A "Change sample group" button, labeled as a testing tool, reopens the group so you can recalculate.
- **Why:** Comparing different groups is the point of this slice, and re-entering everyone each time would be slow.
- **Alternatives:** Start a new event for every test.
- **What we give up:** The slice does not behave exactly like the real product, where locations are deleted and the event locks after the calculation.
- **What would change our mind:** Adding real locations. The button has to go before then.

## 11. Compare trips by time, not distance

- **Choice (2026-12-30):** Travel time alone decides the midpoint. The "distance only" option is gone, and miles are shown for information.
- **Why:** Time is what people feel. A mile takes about 20 minutes on foot and far less by train, so equal miles can be very unequal trips. For someone walking from the East Village and someone on the subway from the Upper West Side, "distance only" picked Midtown, at about 45 and 20 minutes. Time picked the West Village, at about 25 each.
- **Alternatives:** Keep both options and let the organizer choose, which was the first plan. It added a question most people have no reason to think about.
- **What we give up:** Stability. Miles stay the same all day, but travel time changes with traffic, train delays and when the group meets.
- **What would change our mind:** Groups who care more about cost or how far they walk than about minutes.

## 12. Get travel times from Google Maps

- **Choice (2026-12-30):** Use Google Maps for subway, car and walking times. It stays switched off until a small trial against trips we know looks right.
- **Why:** One source covers all three, and it includes predicted traffic. Our sample formula for cars was a flat 5 minutes a mile, which is not how New York traffic works.
- **What the trial showed (2026-12-31):** 4 of 10 trips from Kips Bay fit what we expected. We switched Google on anyway, because most misses looked like a different starting point within the neighborhood. Driving to Williamsburg came out 7 minutes short, probably because Google doesn't count waiting for an Uber. We left car times as Google gives them.
- **Alternatives:** MTA schedules, which are free and can be stored, but cover only the subway and would need our own route planner.
- **What we give up:** Google's times can't be saved, so results vary from day to day and the fairness rule has to be tested on fixed numbers. Starting points are also sent to Google. "Subway" is a preference, so a route may include a bus. The check page on test links shows which trains and buses Google really uses.
- **What would change our mind:** The trial showing poor subway times, or the monthly limit being too small for the pilot.
- **How friends see the result:** See decision 19.

## 13. Stop before the free limit so it never costs money

*Updated 2027-01-01: each person usually takes 16 lookups, or 17 if they pick Subway, and showing the times to everyone takes a few more. The limit covers about 240 people. Close groups take more, because we check walking too. See decisions 19, 25, 30 and 40.*

- **Choice (2026-12-30):** Count every lookup before making it, and refuse once 4,950 are used in a month. Each person takes 15, one per meeting spot besides their own neighborhood. Checking more spots lowers the number of people, never raises the cost.
- **Why:** Google's free allowance for car trips in traffic is 5,000 a month. Counting every way of travelling against that one number is simple and leaves a margin. If the counter can't be reached, we refuse, so a fault can't lead to a bill.
- **Alternatives:** Separate limits for each way of travelling, which would allow more people because walking has a larger allowance. Or relying on Google's budget alerts, which we couldn't confirm would stop spending.
- **What we give up:** Some free capacity, and one busy day could use up the whole month. A failed calculation still counts. The counter only sees this app, so the Google account must not be used for other Maps projects.
- **What would change our mind:** Reaching the limit regularly.

## 14. Ask when the group is meeting

- **Choice (2026-12-30):** The organizer enters a meeting time, always in New York time. Subway trips are planned to arrive by then. Car trips assume leaving 30 minutes before, because Google can't plan a drive by arrival time.
- **Why:** The same trip can take very different times at 6 pm on a Friday and 11 am on a Sunday.
- **Alternatives:** Use the time right now, which is wrong for anyone planning ahead.
- **What we give up:** One more question during setup.
- **What would change our mind:** Most groups using it to meet right away.

## 15. Judge the fairness rule against real people's choices

- **Choice (2026-12-30):** Keep a set of cases where a person picks the fairer of two spots before seeing the app's answer. Score the current rule and several alternatives on the same cases.
- **Why:** Automated tests only show that the code follows the rule. They can't show that the rule feels fair.
- **Alternatives:** Adjust the rule whenever a result feels off, which is quicker but easy to fool ourselves with.
- **What we give up:** Time spent collecting answers. So far they come from one person, so they describe that person's idea of fair.
- **What we learned first:** A 3 minute allowance matched all 7 cases in round 1, then only 1 of 6 in round 2. Holding cases back stopped us from shipping the wrong rule.
- **How we avoid fooling ourselves:** Some cases are held back until a rule has been proposed. The minutes are fixed, so a miss is about the rule, not the travel data.

## 16. Keep the monthly counter in Upstash Redis

- **Choice (2026-12-30):** Store the count of Google lookups in Upstash Redis, added through Vercel.
- **Why:** The job is one number that must never be miscounted. Redis adds to a number and returns the new total in a single step, so two groups calculating at once can't both take the last places. It can also delete data automatically after a set time, which suits the 2 hour location rule when we build shared events.
- **Alternatives:** Supabase, a full database with sign-in and live updates. It could do this job too, but needs more setup than one number justifies. Other databases such as Neon have the same tradeoff.
- **What we give up:** Redis is poor at questions across lots of records, such as "which neighborhoods win most often?" We may need a second database later.
- **What would change our mind:** Adding accounts, saved preferences or event history. Supabase would then be the stronger choice, and the counter is small enough to move there.

## 17. Suggest walking or the subway later, not in the first version

- **Choice (proposed 2026-12-30):** Everyone picks their own way of travelling for now. Later, after the midpoint is chosen, compare walking and the subway for that one spot and tell people if the other is quicker or about the same.
- **Why:** In our Google trial from Kips Bay, the subway beat walking on all four trips where we had both, by about 5 to 13 minutes. So the time saved would often be small, while making the share link work matters to every group.
- **Alternatives:** Let the app pick the faster way for every person and every spot. That could find a better midpoint, but doubles the Google lookups and cuts the free limit from 330 people a month to about 165.
- **What we give up:** Someone who picks walking for a long trip can pull the midpoint toward them, and we won't point out that the subway would be faster.
- **What would change our mind:** Groups getting odd midpoints because someone chose a slow way to travel. A version of this happened: see decision 30, which checks walking for close groups only.

## 18. Share events with a private link, without accounts

- **Choice (2026-12-31):** Anyone with the link can join. Each phone keeps a secret that proves who it is, and the organizer's secret gives them extra controls. Events live in the same Upstash database as the counter.
- **Why:** Asking friends to sign up for one meetup would stop many of them from joining.
- **Alternatives:** Accounts, which would let people switch phones and keep a history, but add a step before anyone can join.
- **What we give up:** If the organizer clears their browser or switches phones, they lose their controls. Anyone the link is forwarded to can join and see names and neighborhoods.
- **What would change our mind:** Organizers getting locked out, or people wanting to reuse the same group.

## 19. Show travel times to the whole group, without saving them

*Changed 2027-01-01. At first, only the person who found the midpoint saw them.*

- **Choice (2027-01-01):** When someone in the group opens the result, their phone asks for everyone's times to the midpoint. The times disappear when they leave the page.
- **Why:** Seeing the numbers is what makes the midpoint feel fair, so everyone should be able to. As we read Google's rules, its times can't be saved, so we look them up again instead of passing on a saved copy.
- **Alternatives:** Save the finder's times for 24 hours and show everyone that copy. It would cost no extra lookups and every phone would match, but Google's terms ban it, however short the time. They say no caching "except as expressly permitted", and for routes the only exception beyond place IDs is map coordinates, for up to 30 days (checked 2027-01-01: [main terms, 3.2.3](https://cloud.google.com/maps-platform/terms), [routes terms, section 20.3](https://cloud.google.com/maps-platform/terms/maps-service-terms)). Show them only to the person who finds the midpoint, which was the first version and costs nothing extra. Or push the same numbers to every open page at once, which costs nothing extra but misses anyone who opens the link later.
- **What we give up:**
  - More lookups: one per person in the group each time someone opens the result, plus one or two more in some cases. For four people on the subway, that's about 15 on top of 68. The month now covers about 240 people, down from about 290.
  - Times can differ a little between phones. Traffic changes, and shared locations have been deleted, so later lookups start from the middle of the neighborhood.
- **Limits:** Each person can load them 5 times per event. They stop being shown when 500 lookups are left in the month, so those can go to new midpoints.
- **What would change our mind:** Reaching the monthly limit, or the differences confusing people.

## 20. Let the database delete locations

- **Choice (2026-12-31):** Save each shared location with its deletion time in the same step. Delete all of them as soon as the midpoint is found. Otherwise they go 2 hours after everyone has joined, and after 24 hours at most.
- **Why:** The database removes them on time even if our own code never runs again.
- **Alternatives:** A cleanup job that runs on a schedule, which can fail without anyone noticing.
- **What we give up:** Groups that take more than a day to join fall back to the middle of a neighborhood, which is less accurate.
- **What would change our mind:** Many groups planning days ahead and getting poor midpoints.

## 21. Check for updates every few seconds

- **Choice (2026-12-31):** An open event page checks for changes every 5 seconds, slows down after 3 minutes, pauses when it's hidden, and stops once there's a midpoint.
- **Why:** It's simple and cheap. Five people with the page open for 10 minutes use under 600 of the 500,000 free database commands a month.
- **Alternatives:** A live connection that pushes changes instantly, which is more to build and run.
- **What we give up:** A delay of a few seconds before a new person shows up.
- **What would change our mind:** Much more traffic, or features where a few seconds matter.

## 22. Count what happens in our own database

- **Choice (2026-12-31):** Add 1 to a daily total when something happens, and read the totals with a command.
- **Why:** It answers "is it working and is anyone using it?" with no personal data, no extra service and no page to protect.
- **Alternatives:** A private stats page, which we planned first, but it's one more thing to build and protect. Or an analytics service, which gives charts and visitor journeys but sends data about our users to another company.
- **What we give up:** Charts, alerts, and knowing where people drop out. If the database itself goes down, that failure can't be counted.
- **What would change our mind:** Needing to know why people leave partway, or missing an outage.

## 23. Save a little context with each fairness answer

*Built on the `feedback-details` branch and parked there on 2026-12-31. The public site only counts yes and no.*

- **Choice (2026-12-31):** Save the midpoint, group size, ways of travelling, the step of the rule that decided it, and an optional better spot. Leave out names, starting neighborhoods, event links and travel times.
- **Why:** A count of "no" answers says something is wrong but not what. This shows patterns, such as big groups or one part of the rule getting more "no" answers.
- **Alternatives:** Save the whole group, which would let us replay it, but would keep people's starting points for good and Google's times against its rules.
- **What we give up:** We can't rerun the exact group. Turning a "no" into an eval case still means asking the person about it.
- **What would change our mind:** Too many "no" answers that we can't explain from the patterns.

## 24. Let people start anywhere, and meet in 34 places

*Updated 2027-01-01: Cobble Hill, Greenpoint, Bowery and Dutch Kills became meeting spots, making 34. More spots means more competition for each group's shortlist, so we now check 16. See decision 25.*

*Updated 2027-01-01: friends who start close together can also meet in the neighborhoods around them. See decision 30.*

- **Choice (2026-12-31):** Separate where people can start (319 places: the 34 meeting spots and 285 more, mostly from the city's own list) from where they can meet (30 spots across the five boroughs and Jersey City). People search by typing.
- **Why:** With only 16 mostly Manhattan spots, two friends in Queens could be sent to Manhattan.
- **Alternatives:** Google's address search, which is more exact but adds another Google limit and asks for a home address. Or only adding Bushwick and Jersey City, which still leaves most of the city out.
- **What we give up:** A neighborhood is less exact than an address, especially in big ones. The 34 spots are our own picks, and some areas have no spot nearby.
- **What would change our mind:** Groups saying the spot is fair but they'd never go there, or asking for the same missing area.

## 25. Check 16 of the 34 spots for each group

*Updated 2027-01-01: 16, was 15. Adding four spots pushed the West Village off the shortlist for a real group where Google had shown it was best. In the simulation, the extra spots still give better results overall, and a 16th place helps a little more. We give up about 20 people a month. The notes below are from the move to 15.*

- **Choice (changed 2027-01-01, was 12):** Use rough distance estimates to choose the 15 quickest-looking spots, then let Google's times decide between them.
- **Why:** Checking all 30 would cover about 165 people a month for free. Checking 15 covers about 330.
- **What changed our mind:** With real Google times, 12 spots found the best one in 4 of 5 groups. For Forest Hills by car, Harlem and Hoboken, it missed the West Village and made the longest trip 12 minutes longer. Our estimate had made long car trips too slow.
- **Alternatives:** Keep 12 and only fix the car estimate, which still missed that spot. Or spread the 12 spots further apart, which barely helped in the simulation.
- **What we give up:** About 80 people a month compared with 12, and a better spot can still be missed. The simulation in evals/RESULTS.md estimates how often.
- **How we avoid fooling ourselves:** The check page now uses five new groups, because the first five shaped this fix.
- **What the new groups showed (2027-01-01):** 3 of 5 had the same winner. In the other two, the longest trip was 3 minutes shorter and 2 minutes longer, so no group lost more than 5 minutes.
- **What would change our mind:** More groups showing misses of more than 5 minutes, or running out of lookups.

## 26. Offer "Subway" and "Subway + bus"

- **Choice (2026-12-31):** Keep both, instead of one "Public transit" option. Subway includes PATH.
- **Why:** Many New Yorkers avoid the bus, but some areas depend on it.
- **How PATH works:** PATH lists its trains as rail, not subway. For trips that start or end in New Jersey or Staten Island we ask Google for all rail. Everywhere else we ask for subway only, so commuter trains like the LIRR stay out.
- **Alternatives:** One "Public transit" option with Google's best mix, which is simpler but ignores people who won't take a bus.
- **The ferry:** It has no option of its own. Google added the Staten Island Ferry to a "Subway" trip by itself. We haven't checked the NYC Ferry.
- **What we give up:** One more choice on the form. New Jersey and Staten Island trips could include a commuter train.
- **What real Google routes showed (2026-12-31):** 10 of 10 as hoped. Both Jersey City area trips used PATH, no "Subway" trip used a bus, and the St. George trip used the ferry.
- **What would change our mind:** Subway trips that turn out to use buses, or Jersey City trips without PATH.

## 27. Suggest places with Claude and Google together

- **Choice (2027-01-01):** Claude decides what to search for, our code searches Google Maps, then Claude picks from the results. Claude answers with a reference like "A0", and our code adds the name and link from Google.
- **Why:** Claude can't invent a place, because anything not in Google's results is dropped. Our code also drops places over a mile away, since Google only leans toward an area.
- **Why this Google service:** Maps Experience agent tools (Google used to call it Maps Grounding Lite) is made for use with AI, and 10,000 searches a month are free. We stop at 9,900. Each place has to link to Google Maps. Google's regular Places service was our first idea.
- **Alternatives:** Ask Claude directly, which risks places that closed or never existed. Or let Claude search freely in a longer conversation, which costs more and is harder to test.
- **What we give up:** Claude only sees up to 15 places per list. It also can't see tonight's events or what's trending, so it says so.
- **What would change our mind:** Evals showing that good places are often missing from Google's results.

## 28. Show one place if it suits everyone, otherwise 2 or 3

- **Choice (2027-01-01):** One answer when a single place works for the whole group. Otherwise 2 or 3, with who each suits and what it misses.
- **Why:** The group wants a decision, not a list to scroll through. When no place suits everyone, people should see why each one is there.
- **Alternatives:** About five places every time, which was the first plan.
- **What we give up:** Variety. "Want something different?" covers that.
- **What would change our mind:** Groups often asking for a change after seeing one place.

## 29. Cap AI spending at $5 a month

- **Choice (2027-01-01):** Before each list, set aside the most it could cost, then give back what it didn't use. Stop when $5 could be passed. Each group gets 5 lists, and each visitor 25 a day. Test links and the public site share the $5.
- **Why:** Prepaid credits with auto-reload off are the real stop. Our counter stops earlier, so people get a clear message and the Google Maps buttons.
- **Model:** Start with Claude Opus 5.6, the strongest of the three we'd consider. The evals will show if Sonnet or Haiku is good enough for less. Changing it is one setting, `AI_MODEL`.
- **What we give up:** With Opus, the last 20 cents or so of each month can't be used. If a request times out, we count it at its highest possible cost.
- **Alternatives:** Pay as you go with a spending alert, which warns but doesn't stop. Or start with the cheapest model, before knowing whether its answers are good enough.
- **What would change our mind:** Groups often reaching the limit, or the evals showing a cheaper model is just as good.

## 30. Don't send a close group out of their way

- **Choice (2027-01-01):** Nobody should travel farther than the distance between the two people who start farthest apart.
  1. Run the fairness rule from decision 3.
  2. If its winner breaks that limit, run the rule again on only the spots that don't.
  3. Take that second winner if its gap is 15 minutes or less (or no bigger than the first winner's), and its longest trip is at most 5 minutes longer. Otherwise keep the first.
  4. If everyone starts within 2 miles of each other, also consider their own neighborhoods and the ones around them, not just the 34 usual spots. For spots within a mile of someone taking a train or bus, check walking too, and use the quicker way.
- **Why:** Two friends taking the subway from Kips Bay and Midtown were sent to Union Square, with trips of about 10 and 15 minutes. It was fair on paper, but it's south of both of them. They could have met in or between their own neighborhoods.
- **How common it was:** In a simulation of 2,000 made-up close groups, 73% to 77% were sent out of their way. Now it's under 1%. The longest trip got shorter for about 87% of them, and was never more than 5 minutes longer. This uses our rough estimates, not Google's times.
- **Alternatives:**
  - Add only Murray Hill. That fixes one pair.
  - Pick the middle of the map. It ignores trains, and could land somewhere slow for everyone.
  - Ban out-of-the-way spots completely. It's simpler, but forces a slow trip where the trains between two neighborhoods are bad.
  - Check walking for everyone. That could double the lookups for groups it would rarely help.
- **What we give up:**
  - Some in-between neighborhoods are quiet, with fewer places to go.
  - Close groups use more of the free limit. Kips Bay and Midtown use 44 lookups to find the spot, up from 28.
  - A trip can be up to 5 minutes longer than the quickest spot we found.
  - The rule is harder to explain, and 2 miles, 1 mile and 5 minutes are our own numbers.
- **Side effect:** Steps 1 to 3 apply to every group, so a few that start farther apart change too. By our estimates, Bushwick and Jackson Heights now meet in Long Island City, not Kips Bay.
- **How we'll test it:** The 18 fairness cases only contain minutes, so they can't test this. We added 11 close groups. A person names the spots that make sense before seeing the app's answer.
- **What the first answers showed (2027-01-01):** With Google's times, the app agreed on all 3 groups that count: East Village and West Village (Union Square), Upper East and Upper West Side (Midtown), and Williamsburg and Greenpoint (Williamsburg). Kips Bay and Midtown now get Murray Hill, but that pair led to the rule. Six groups still need a Google check. With our estimates alone, the app agreed on only 2 of 9, so Google's times matter a lot for close groups. Two answers named places we didn't have, Bowery and Dutch Kills, so we added them. Those two cases are now an easier test. All the answers come from one person.
- **What would change our mind:** Groups sent somewhere with nothing to do, or Google's times often disagreeing with our estimates.

## 31. Let anyone find the midpoint once everyone has joined

- **Choice (2026-12-31):** While someone is missing, only the organizer can go ahead. Once everyone has joined, anyone can. The app first asks "Is everyone's info right?" and says how many people will be counted. Then the event locks.
- **Why:** The organizer might be busy, and the group shouldn't have to wait. The count is there because an early test left out a friend who hadn't been added, and nobody noticed.
- **Alternatives:** Only the organizer, which was the first plan.
- **What we give up:** Someone could tap before a friend fixes a mistake, and the group would need a new event. If two people tap at once, the app calculates only once.
- **What would change our mind:** Groups often starting over because someone tapped too early.

## 32. Sharing a phone's location is optional, and never exact

- **Choice (2026-12-31):** Ask for a location only after someone taps "Use my location". Round it to about a block before saving it. Friends only see the nearest neighborhood.
- **Why:** It makes travel times more accurate without keeping anyone's doorstep. People who don't want to share can search for a neighborhood.
- **Alternatives:** Neighborhoods only, which is more private but less accurate. Or typed addresses, which means handling people's home addresses.
- **What we give up:** It uses where someone is now, not where they'll leave from, so the page says so.
- **What would change our mind:** Most people skipping it, or using it from the wrong place.

## 33. Someone's own neighborhood can be the midpoint

- **Choice (2026-12-31):** If a person's own neighborhood wins under the rules, keep it.
- **Why:** The rules already limit how uneven the trips can be. Avoiding it would make trips longer just to look fair.
- **Alternatives:** Avoid people's own neighborhoods unless nothing else comes close.
- **What we give up:** It may not feel like meeting in the middle, since one person barely travels.
- **What would change our mind:** "No" answers to the fairness question from groups where this happened.

## 34. Route to one fixed point in each neighborhood, for now

- **Choice (2026-12-31):** "See my route" goes to the same point we use to work out travel times. Google shows it as whatever address is nearest.
- **Why:** The route matches the result, and it was good enough for a first version.
- **Alternatives:** Use a landmark or station people know, such as Union Square Park. Or send people to the neighborhood's name, which lets Google pick a different center with different times.
- **What we give up:** A random address can look like the place to meet.
- **What would change our mind:** Friends going to that address. Group ideas should help, because each place has its own link.

## 35. Test on a private link, then go public

- **Choice (2026-12-31):** Build each feature on its own branch with a private link. Merge it into the public site only after the owner has tried it and said yes.
- **Why:** Friends use the public site, and the real Google and Claude accounts can only be tested on a deployed link.
- **Alternatives:** Put every change straight on the public site, which is quicker but lets friends find the mistakes.
- **What we give up:** Finished work waits, and branches drift apart. `feedback-details` will need some work to merge, because the neighborhood picker has changed since.
- **Good to know:** The private and public sites share the same monthly limits, so testing uses up some of the free lookups.
- **What would change our mind:** Branches waiting so long that merging them costs more than it saves.

## 36. Ask the whole group, not one person

- **Choice (2027-01-01):** Everyone taps what they're up for and can add a note. The AI makes one list that everyone sees. People vote for every place they'd be happy with, and anyone can ask for a change.
- **Why:** With one person typing, quieter friends don't get a say. Voting for several places finds one most people like. With one vote each, three people could pick three different places.
- **Alternatives:** The three Google Maps buttons, which leave the work to the group and now serve as the backup. Or a chatbot everyone can watch but only the organizer types into.
- **What we give up:** More steps, and some people won't answer. That's why "Get ideas now" can start early. It shows from the beginning, greyed out until someone answers, because hiding it was confusing.
- **What would change our mind:** Most groups skipping it, or only one person ever answering.

## 37. Send the AI as little as possible

- **Choice (2027-01-01):** Claude gets people's answers, the midpoint and the meeting time. It sees "Person 1", not names, and never where anyone starts. Our code puts the names back. Google only gets the search words and the midpoint.
- **Why:** It doesn't need more than that to suggest a place.
- **What we give up:** Anything people type in the box is sent as it is, including a name. Claude's maker, Anthropic, keeps requests for 30 days, which the model we use requires. The form says so.
- **Alternatives:** A model that doesn't require those 30 days, if it does as well in the evals.
- **What would change our mind:** People not answering because of that notice.

## 38. Judge the AI with automatic checks and people's judgment

- **Choice (planned, not built yet):** Check automatically that every place is real, near the midpoint and linked. For whether a list suits the group, a person grades a sample first. A second AI grades the rest only once it agrees with that person. Run Opus, Sonnet and Haiku on the same groups, and use the cheapest that passes.
- **Why:** A midpoint is a numbers question. A recommendation can have several good answers, so grading it takes judgment.
- **What we have so far:** Five example groups from the owner, in evals/group-ideas.json, including one where "not loud" clashes with "fun and lively".
- **Alternatives:** Try a few groups and go by feel, which is quicker but won't show whether a change made things worse.
- **What we give up:** Time spent grading, and money. Comparing all three models could cost about $5, separate from the $5 a month, so each paid run needs the owner's OK.
- **What would change our mind:** The second AI not agreeing with people often enough to trust.

## 39. Keep the keys out of the code, and limit what they can do

- **Choice (2026-12-31, updated 2027-01-01):** Keys live only in Vercel's settings. The Google key only works with the two services we use. Set the Claude key to never expire, and keep its account prepaid with auto-reload off.
- **Why:** The code is on GitHub, so a key in it could be copied. A key that expires would quietly switch off group ideas.
- **Alternatives:** A key that expires every month, which is safer if it leaks but has to be replaced each time.
- **What we give up:** A leaked key keeps working until we delete it. For Claude, the most it could cost is the prepaid credit. Google is the bigger risk, because our counter can't see someone else using the key, and Google wouldn't let us set a daily limit.
- **Other protection:** Each visitor has a daily limit, so one person can't use up the month.
- **What would change our mind:** Any sign of use we don't recognize, or more people working on the project.

## 40. Tell people when the bus would be quicker

- **Choice (2027-01-01):** After the midpoint is found, check the bus for anyone who picked Subway. If it would save 5 minutes or more, show a tip under their trip with the time by subway + bus.
- **Why:** Some close neighborhoods, like Bushwick and Bed-Stuy, or Chelsea and Hell's Kitchen, are awkward to travel between by subway alone.
- **Alternatives:** Count the bus while choosing the midpoint. That could find a closer spot, but it goes against what the person picked and uses many more lookups.
- **What we give up:** One more lookup for each subway rider. The midpoint doesn't change, so a group might still meet somewhere chosen for the train. The person who finds the midpoint sees everyone's tips. Everyone else sees only their own, to save lookups. If the check fails or the month's limit is reached, the result appears without tips.
- **What would change our mind:** The bus rarely being quicker in real groups.

## 41. Let people share the link at any point, and take over their own name

- **Choice (2027-01-01):** Everyone in the group sees the link, before and after the midpoint is found. If the organizer added a friend, that friend can open the link and tap "I'm Sam" to take part from their own phone.
- **Why:** When the organizer added everyone, only the organizer could answer, vote or ask for changes. That defeats the point of asking the whole group.
- **Alternatives:** Let anyone with the link take part without saying who they are, which is easier but makes votes meaningless. Or a separate link for each friend, which is safer but means more to send.
- **What we give up:** Anyone with the link can tap a name that isn't theirs, and it can't be undone after the midpoint is found. Each name only works once, and nobody can take over the organizer or a friend who joined from their own phone.
- **What stays the same:** Someone who wasn't counted can look at the result, but can't join in. Adding them would change the midpoint.
- **What would change our mind:** People tapping the wrong name, or groups often wanting to add someone late.
