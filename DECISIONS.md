# Decisions

The main technical choices for the first slice.

**Status: approved on 2026-12-29.**

## 1. Build it as one Next.js app in TypeScript

- **Choice:** One Next.js project holds the pages now and can hold the private server code later. TypeScript checks for mismatched data before the site runs.
- **Why:** The next version needs a server, to share an event between phones and to keep and delete exact locations safely. Next.js lets us add that without starting over.
- **Alternatives:** A plain HTML and JavaScript site, which is simpler but has no server. A native phone app, which has better location access but makes friends install something before they can join.
- **What we give up:** More setup and more updates to keep up with than a plain site.
- **What would change our mind:** If people needed background location or push notifications, a native app would make more sense.

## 2. Use a fixed list of meeting spots, not the point in the middle of the map

- **Choice:** Compare 16 named neighborhoods and pick the fairest.
- **Why:** The geographic middle of a group can land in the East River or far from a subway. A named neighborhood is somewhere people can actually meet, and we can explain why it won.
- **Alternatives:** The geographic middle, or a grid of hundreds of points across the city.
- **What we give up:** Precision. The best spot might be between two neighborhoods, or in one we left out.
- **What would change our mind:** Pilot groups often saying the pick is close but not quite right, or many people starting outside these 16 neighborhoods.

## 3. Balance speed and fairness, and serve the majority

- **Choice (updated 2026-12-30):** Start with the spot whose longest trip is shortest. If the gap between the longest and shortest trips is under 15 minutes, pick it. If the gap is bigger, switch to the most even spot that adds no more than 4 minutes to the longest trip. In groups of 5 or more, don't switch if it slows most people down.
- **Why:** People told us a gap under 15 minutes is fine. They only want to trade speed for fairness when one person is clearly worse off, and in a big group they don't want everyone slowed down for one person.
- **What it replaced:** The first rule always took the most even spot within 5 minutes of the best. It could pick trips of 32 and 33 minutes over trips of 20 and 30, which nobody wanted. It matched 11 of 18 example cases. The new rule matches all 18, including 5 it had never seen.
- **Alternatives:** The lowest total time, which can leave one person with a very long trip. A simple 3 minute allowance, which failed on new cases.
- **What we give up:** Simplicity. The rule has three cut-offs (15 minutes, 4 minutes, 5 people), and a small change in travel time near a cut-off can change the result.
- **What would change our mind:** Other people's answers. All 18 so far come from one person, and the majority step rests on two cases.

## 4. Use a sample travel table, not live routes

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
- **Alternatives:** MTA schedules, which are free and can be stored, but cover only the subway and would need our own route planner.
- **What we give up:** Google's times can't be saved, so results vary from day to day and the fairness rule has to be tested on fixed numbers. Starting points are also sent to Google. "Subway" is a preference, so a route may include a bus. The check page on test links shows which trains and buses Google really uses.
- **What would change our mind:** The trial showing poor subway times, or the monthly limit being too small for the pilot.
- **How friends see the result:** See decision 19.

## 13. Stop at 330 people a month so it never costs money

*Updated again 2026-12-31: each person now takes up to 15 lookups, so the limit covers about 330 people. See decision 25.*

*Updated 2026-12-31: a shared phone location needs 16 lookups instead of 15, so the same limit now covers about 310 to 330 people.*

- **Choice (2026-12-30):** Count every lookup before making it, and refuse once 4,950 are used in a month. Each person takes 15, one per meeting spot besides their own neighborhood. Adding neighborhoods lowers the number of people, never raises the cost.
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
- **What would change our mind:** Groups getting odd midpoints because someone chose a slow way to travel.

## 18. Share events with a private link, without accounts

- **Choice (2026-12-31):** Anyone with the link can join. Each phone keeps a secret that proves who it is, and the organizer's secret gives them extra controls. Events live in the same Upstash database as the counter.
- **Why:** Asking friends to sign up for one meetup would stop many of them from joining.
- **Alternatives:** Accounts, which would let people switch phones and keep a history, but add a step before anyone can join.
- **What we give up:** If the organizer clears their browser or switches phones, they lose their controls. Anyone the link is forwarded to can join and see names and neighborhoods.
- **What would change our mind:** Organizers getting locked out, or people wanting to reuse the same group.

## 19. Show travel times once, to the person who finds the midpoint

- **Choice (2026-12-31):** Travel times go only to the phone that asked for them and are never saved. Everyone else sees the midpoint, the reason, and a button for their own route.
- **Why:** As we read Google's rules, its travel times can't be stored. The route button gives each person live directions for free.
- **Alternatives:** Look the times up again for every friend, which uses more of the free limit and could show different numbers.
- **What we give up:** Friends can't compare everyone's times on their own phones, and a refresh loses them.
- **What would change our mind:** Friends not trusting a midpoint because they can't see the numbers.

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
- **Alternatives:** An analytics service, which gives charts and visitor journeys but sends data about our users to another company.
- **What we give up:** Charts, alerts, and knowing where people drop out. If the database itself goes down, that failure can't be counted.
- **What would change our mind:** Needing to know why people leave partway, or missing an outage.

## 24. Let people start anywhere, and meet in 30 places

*Decision 23, about fairness feedback, is on the feedback-details branch.*

- **Choice (2026-12-31):** Separate where people can start (287 neighborhoods, from the city's own list plus Jersey City and Hoboken) from where they can meet (30 spots across the five boroughs and Jersey City). People search by typing.
- **Why:** With only 16 mostly Manhattan spots, two friends in Queens could be sent to Manhattan.
- **Alternatives:** Google's address search, which is more exact but adds another Google limit and asks for a home address. Or only adding Bushwick and Jersey City, which still leaves most of the city out.
- **What we give up:** A neighborhood is less exact than an address, especially in big ones. The 30 spots are our own picks, and some areas have no spot nearby.
- **What would change our mind:** Groups saying the spot is fair but they'd never go there, or asking for the same missing area.

## 25. Check 15 of the 30 spots for each group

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
- **What we give up:** One more choice on the form. New Jersey and Staten Island trips could include a commuter train. 
- **What real Google routes showed (2026-12-31):** 10 of 10 as hoped. Both Jersey City area trips used PATH, no "Subway" trip used a bus, and the St. George trip used the ferry.
- **What would change our mind:** Subway trips that turn out to use buses, or Jersey City trips without PATH.

## 27. Suggest places with Claude and Google together

- **Choice (2027-01-01):** Claude decides what to search for, our code searches Google Maps, then Claude picks from the results. Claude answers with a reference like "A0", and our code adds the name and link from Google.
- **Why:** Claude can't invent a place, because anything not in Google's results is dropped. Our code also drops places over a mile away, since Google only leans toward an area.
- **Alternatives:** Ask Claude directly, which risks places that closed or never existed. Or let Claude search freely in a longer conversation, which costs more and is harder to test.
- **What we give up:** Claude only sees up to 15 places per list. It also can't see tonight's events or what's trending, so it says so.
- **What would change our mind:** Evals showing that good places are often missing from Google's results.

## 28. Show one place if it suits everyone, otherwise 2 or 3

- **Choice (2027-01-01):** One answer when a single place works for the whole group. Otherwise 2 or 3, with who each suits and what it misses.
- **Why:** The group wants a decision, not a list to scroll through.
- **What we give up:** Variety. "Want something different?" covers that.
- **What would change our mind:** Groups often asking for a change after seeing one place.

## 29. Cap AI spending at $5 a month

- **Choice (2027-01-01):** Before each list, set aside the most it could cost, then give back what it didn't use. Stop when $5 could be passed. Each group gets 5 lists, and each visitor 25 a day. Test links and the public site share the $5.
- **Why:** Prepaid credits with auto-reload off are the real stop. Our counter stops earlier, so people get a clear message and the Google Maps buttons.
- **Model:** Start with Claude Opus 5.6, the strongest of the three we'd consider. The evals will show if Sonnet or Haiku is good enough for less. Changing it is one setting, `AI_MODEL`.
- **What we give up:** With Opus, the last 20 cents or so of each month can't be used. If a request times out, we count it at its highest possible cost.
