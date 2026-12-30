# Product spec

## Problem
Friends in big cities like New York live in different neighborhoods, so someone always travels longer or spends more to meet up. Map apps don't compare routes across a group, so it's hard to know what a fair meeting spot is. This website finds one. It must work on phones and desktop, and phones come first. We are piloting in New York City.

## User flow
1. The organizer opens the site and taps "Find a midpoint".
2. The organizer enters their name and picks the group size from a dropdown (2 to 7, including themselves) and says when the group is meeting.
3. The organizer gets a link to share in a group chat.
4. Each person, including the organizer, adds their name, says where they are starting from, and says whether they are coming by subway, car/Uber, or walking. For the starting point they can share their phone's location or pick a neighborhood from a list. The list is always offered, so nobody has to share an exact location.
5. While people join, everyone sees how many have joined, such as "3 of 5".
6. The organizer can tap "Determine the midpoint" once at least two people have joined, even if others haven't.
7. Everyone sees the midpoint, plus each person's name, travel time, distance and way of travelling. Times are rounded to 5 minutes and distances to half a mile.
8. Everyone sees "What are you looking to do in this area?" with "Grab drinks", "Eat at a restaurant" and "Do an activity". Only the organizer can choose.
9. Everyone sees the top 5 or 6 matching places near the midpoint, with each one's distance from it. Tapping a place opens it in Google Maps.
10. To start over, people create a new event from the navigation bar.

## What makes a midpoint fair
- Compare trips by travel time only. Distance is shown for information and never affects the choice. (Changed 2026-12-30. The first version also offered "distance only".)
- Compare a list of possible meeting spots.
- Find the spot where the longest trip is as short as possible.
- Among spots whose longest trip is within 5 minutes of that, pick the one with the smallest gap between the longest and shortest trips.
- If there is still a tie, pick the lowest total travel time.
- Show one plain sentence explaining why the spot won.

## Privacy
- Friends in the same event can see each other's neighborhoods. (Changed 2026-12-29. The first version said friends never see each other's locations.)
- Exact phone coordinates stay out of other people's browsers, because no screen needs them.
- Never put locations in links, logs or analytics.
- Delete everyone's exact location as soon as the midpoint is calculated. If it is never calculated, delete it 2 hours after the event starts.
- Starting points are sent to Google Maps to get travel times. Say so before asking.
- Tell people this in one sentence before asking for their location.

## Travel times and the monthly limit
- Travel times come from Google Maps for subway, car and walking, planned around the meeting time.
- Never pay for lookups. Stop at 330 people a month, which stays inside Google's free allowance.
- After that, say "We've reached this month's limit for calculating midpoints. Please try again next month."
- If we can't tell how much of the limit is left, don't look anything up.

## Later versions, not now
Accounts, saved preferences, recalculating or adding people after the midpoint is shown, comparing cost, and a chatbot for choosing what to do.
