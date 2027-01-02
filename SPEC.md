# Product spec

## Problem
Friends in big cities like New York live in different neighborhoods, so someone always travels longer or spends more to meet up. Map apps don't compare routes across a group, so it's hard to know what a fair meeting spot is. This website finds one. It must work on phones and desktop, and phones come first. We are piloting in New York City, Jersey City and Hoboken.

## User flow
1. The organizer opens the site and taps "Find a midpoint".
2. The organizer enters their name, picks the group size from a dropdown (2 to 7, including themselves) and says when the group is meeting.
3. The organizer gets a link to share in a group chat.
4. Each person, including the organizer, adds their name, says where they are starting from, and says whether they are coming by subway, subway + bus, car/Uber, or walking. Subway includes the PATH train. For the starting point they can share their phone's location or search for any neighborhood in the area. Search is always offered, so nobody has to share a location. The organizer can also add a friend who can't open the link.
5. While people join, everyone sees how many have joined, such as "3 of 5".
6. The organizer can find the midpoint once they have added their own trip and at least one other person has joined. Once everyone has joined, anyone in the group can. The app asks "Is everyone's info right?" first and says how many people will be counted.
7. Everyone sees the midpoint, why it was chosen, and each person's neighborhood and way of travelling. Everyone in the group also sees each person's travel time and distance, rounded to 5 minutes and half a mile. Everyone gets a button that opens their own route in Google Maps.
8. The event locks. Nobody can join, leave or change their trip. The link can still be shared, and a friend the organizer added can open it, tap their own name, and take part from their phone.
9. Everyone sees "What are you looking to do in this area?" with "Grab drinks", "Eat at a restaurant" and "Do an activity". Each opens a Google Maps search at the midpoint. When group ideas are switched on, they replace these buttons, which stay as the backup.
10. Everyone is asked "Does this spot feel fair?"
11. To start over, people tap "Find new midpoint" in the navigation bar.

## What makes a midpoint fair
- Compare trips by travel time only. Distance is shown for information and never affects the choice. (Changed 2026-12-30. The first version also offered "distance only".)
- Compare a list of 34 possible meeting spots across the five boroughs and Jersey City. For each group, check 16 spots, chosen by rough estimate. People can start anywhere, not just at a meeting spot.
- If everyone starts within 2 miles of each other, also consider their own neighborhoods and the ones around them. For spots within a mile of someone taking the subway or bus, use the walking time if it's quicker.
- The ideal is a spot that is quick and equally far for everyone. When there isn't one, balance speed and fairness, and serve the majority. (Changed 2026-12-30, after talking to people and testing 18 example cases.)
- Start with the spot where the longest trip is as short as possible. If tied, take the lowest total travel time.
- If the gap between the longest and shortest trips there is under 15 minutes, that's fair enough. Pick it.
- Otherwise, pick the spot with the smallest gap that adds no more than 4 minutes to the longest trip. If tied, take the lowest total travel time.
- In groups of 5 or more, don't switch to a more even spot if it makes the trip longer for more than half the group.
- Use common sense: nobody should travel farther than the distance between the two people who start farthest apart. If the winner breaks this, take the fairest spot that doesn't, as long as its gap is 15 minutes or less and its longest trip is at most 5 minutes longer. (Added 2027-01-01, after friends in Kips Bay and Midtown were both sent to Union Square.)
- Show one plain sentence explaining why the spot won.
- Once the spot is chosen, check the bus for anyone who picked Subway. If it would save 5 minutes or more, show a tip. It never changes the spot.

## Privacy
- Friends in the same event can see each other's names, neighborhoods and ways of travelling. Anyone with the link can too.
- Exact locations never reach other people's browsers. They are rounded to about a block before they are saved.
- Never put locations in links, logs or analytics.
- Delete every shared location as soon as the midpoint is found.
- If the midpoint isn't found, delete locations 2 hours after everyone has joined, and never keep one longer than 24 hours. After that, use the person's nearest neighborhood, say so, and let them share again.
- Delete the whole event a day after the meeting time.
- Starting points are sent to Google Maps to get travel times.
- Tell people this in one sentence before asking for their location.

## Travel times and the monthly limit
- Travel times come from Google Maps for subway, subway + bus, car and walking, planned around the meeting time.
- Never pay for lookups. Stop at 4,950 a month, which is about 240 people if everyone opens the result and stays inside Google's free allowance.
- Don't save travel times, because Google doesn't allow it.
- After that, say "We've reached this month's limit for calculating midpoints. Please try again next month."
- If we can't tell how much of the limit is left, don't look anything up.

## Knowing it works
- Count links created, people joined, midpoints found, fairness answers and failures by cause, per day.
- Store totals only, never names, locations or links. Read them from the database, not from a page on the site.

## Ideas for what to do, as a group
1. Under the midpoint, each person taps what they're up for: food, drinks, coffee, something active, culture. They can pick several.
2. Below that is an optional box: "Describe important things to consider. For example: if you picked food, do you have any dietary restrictions? If so, list them out. Is there a specific vibe you prefer for the restaurant, budget limits, etc?"
3. Once everyone has answered, or someone taps "Get ideas now" (greyed out until there is an answer), everyone sees the same answer. If one real place near the midpoint suits everyone, show only that one. If not, show 2 or 3 and explain why each is recommended. (Changed 2027-01-01, was about five.)
4. People tap a thumbs up on every place they'd be happy with. The place with the most moves to the top.
5. Anyone can ask for something different, with up to five lists per group in total. Everyone sees the request and the new list.
- Places must come from Google Maps, within a mile of the midpoint, and link to it.
- Say so when something can't be checked, such as tonight's events, what's trending, or whether food is safe for an allergy.
- Spend at most $5 a month on AI, then show the three Google Maps buttons instead.
- Send the AI what people wrote and the midpoint, never names or starting points. Our copy is deleted with the event. Anthropic, which makes Claude, keeps requests for 30 days, and the form says so.

## Later versions, not now
Accounts, saved preferences, recalculating or adding people after the midpoint is shown, comparing cost, and suggesting when to walk instead of taking the subway, or the other way round.
