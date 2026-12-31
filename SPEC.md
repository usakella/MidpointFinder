# Product spec

## Problem
Friends in big cities like New York live in different neighborhoods, so someone always travels longer or spends more to meet up. Map apps don't compare routes across a group, so it's hard to know what a fair meeting spot is. This website finds one. It must work on phones and desktop, and phones come first. We are piloting in New York City.

## User flow
1. The organizer opens the site and taps "Find a midpoint".
2. The organizer enters their name, picks the group size from a dropdown (2 to 7, including themselves) and says when the group is meeting.
3. The organizer gets a link to share in a group chat.
4. Each person, including the organizer, adds their name, says where they are starting from, and says whether they are coming by subway, car/Uber, or walking. For the starting point they can share their phone's location or pick a neighborhood from a list. The list is always offered, so nobody has to share a location. The organizer can also add a friend who can't open the link.
5. While people join, everyone sees how many have joined, such as "3 of 5".
6. The organizer can find the midpoint once they have added their own trip and at least one other person has joined. Once everyone has joined, anyone in the group can. The app asks "Is everyone's info right?" first and says how many people will be counted.
7. Everyone sees the midpoint, why it was chosen, and each person's neighborhood and way of travelling. The person who found it also sees everyone's travel time and distance, rounded to 5 minutes and half a mile. Everyone gets a button that opens their own route in Google Maps.
8. The event locks. Nobody can join, leave or change their trip.
9. Everyone sees "What are you looking to do in this area?" with "Grab drinks", "Eat at a restaurant" and "Do an activity". Each opens a Google Maps search at the midpoint. A list of the top 5 or 6 places comes later.
10. Everyone is asked "Does this spot feel fair?" If they say no, they can pick a neighborhood that would have been better.
11. To start over, people tap "Find new midpoint" in the navigation bar.

## What makes a midpoint fair
- Compare trips by travel time only. Distance is shown for information and never affects the choice. (Changed 2026-12-30. The first version also offered "distance only".)
- Compare a list of possible meeting spots.
- The ideal is a spot that is quick and equally far for everyone. When there isn't one, balance speed and fairness, and serve the majority. (Changed 2026-12-30, after talking to people and testing 18 example cases.)
- Start with the spot where the longest trip is as short as possible. If tied, take the lowest total travel time.
- If the gap between the longest and shortest trips there is under 15 minutes, that's fair enough. Pick it.
- Otherwise, pick the spot with the smallest gap that adds no more than 4 minutes to the longest trip. If tied, take the lowest total travel time.
- In groups of 5 or more, don't switch to a more even spot if it makes the trip longer for more than half the group.
- Show one plain sentence explaining why the spot won.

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
- Travel times come from Google Maps for subway, car and walking, planned around the meeting time.
- Never pay for lookups. Stop at 4,950 a month, which is about 310 to 330 people and stays inside Google's free allowance.
- Don't save travel times, because Google doesn't allow it.
- After that, say "We've reached this month's limit for calculating midpoints. Please try again next month."
- If we can't tell how much of the limit is left, don't look anything up.

## Knowing it works
- Count links created, people joined, midpoints found, fairness answers and failures by cause, per day.
- Save each fairness answer with the midpoint, the group size, the ways of travelling, the step of the rule that decided it, and any better spot they suggested.
- Never store names, starting neighborhoods, links or travel times with either. Read them from the database, not from a page on the site.

## Later versions, not now
A list of real places near the midpoint, accounts, saved preferences, recalculating or adding people after the midpoint is shown, comparing cost, a chatbot for choosing what to do, and suggesting when to walk instead of taking the subway, or the other way round.
