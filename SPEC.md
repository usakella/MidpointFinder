# Product spec

## Problem
Friends in big cities like New York live in different neighborhoods, so someone always travels longer or spends more to meet up. Map apps don't compare routes across a group, so it's hard to know what a fair meeting spot is. This website finds one. It must work on phones and desktop, and phones come first. We are piloting in New York City.

## User flow
1. The organizer opens the site and taps "Find a midpoint".
2. The organizer enters their name, picks the group size from a dropdown (2 to 7, including themselves), and chooses how to compare trips: distance only, or travel time as well.
3. The organizer gets a link to share in a group chat.
4. Each person, including the organizer, adds their name, says where they are starting from, and says whether they are coming by subway, car/Uber, or walking. For the starting point they can share their phone's location or pick a neighborhood from a list. The list is always offered, so nobody has to share an exact location.
5. While people join, everyone sees how many have joined, such as "3 of 5".
6. The organizer can tap "Determine the midpoint" once at least two people have joined, even if others haven't.
7. Everyone sees the midpoint, plus each person's name, travel time, distance and way of travelling. Times are rounded to 5 minutes and distances to half a mile.
8. Everyone sees "What are you looking to do in this area?" with "Grab drinks", "Eat at a restaurant" and "Do an activity". Only the organizer can choose.
9. Everyone sees the top 5 or 6 matching places near the midpoint, with each one's distance from it. Tapping a place opens it in Google Maps.
10. To start over, people create a new event from the navigation bar.

## What makes a midpoint fair
- Compare a list of possible meeting spots.
- Find the spot where the longest trip is as short as possible.
- Among spots whose longest trip is within 5 minutes of that, pick the one with the smallest gap between the longest and shortest trips.
- If there is still a tie, pick the lowest total distance.
- With "distance only", use the same rule with miles instead of minutes, and treat spots within half a mile as close enough.
- Show one plain sentence explaining why the spot won.

## Privacy
- Friends in the same event can see each other's neighborhoods. (Changed 2026-12-29. The first version said friends never see each other's locations.)
- Exact phone coordinates stay out of other people's browsers, because no screen needs them.
- Never put locations in links, logs or analytics.
- Delete everyone's exact location as soon as the midpoint is calculated. If it is never calculated, delete it 2 hours after the event starts.
- Tell people this in one sentence before asking for their location.

## Later versions, not now
Accounts, saved preferences, recalculating or adding people after the midpoint is shown, comparing cost, and a chatbot for choosing what to do.
