# Eval results

Made by `npm run eval`. Don't edit this file by hand.

## Is the rule fair?

| Case | Spot A | Spot B | Person picked | App picks | Result |
|---|---|---|---|---|---|
| 1 | 15, 25 | 28, 29 | A | A | Agree |
| 2 | 10, 10, 10, 40 | 30, 30, 30, 35 | B | B | Agree |
| 3 | 25, 32 | 30, 31 | B | B | Agree |
| 4 | 20, 35 | 41, 41 | A | A | Agree |
| 5 | 15, 20, 30 | 25, 25, 33 | B | B | Agree |
| 5b | 15, 20, 30 | 25, 25, 35 | A | A | Agree |
| 6 | 10, 45 | 40, 41 | B | B | Agree |
| 7 | 20, 30 | 32, 33 | A | A | Agree |
| 8 | 5, 12 | 15, 15 | A | A | Agree |
| 9 | 12, 18, 40 | 30, 35, 44 | B | B | Agree |
| 10 | 30, 60 | 62, 64 | B | B | Agree |
| 11 | 10, 35 | 33, 38 | B | B | Agree |
| 12 | 10, 15, 15, 20, 20, 25, 45 | 35, 35, 35, 40, 40, 40, 45 | A | A | Agree |
| 13 | 10, 22 | 25, 26 | A | A | Agree |
| 14 | 10, 26 | 28, 29 | B | B | Agree |
| 15 | 10, 10, 15, 15, 40 | 30, 30, 30, 35, 42 | A | A | Agree |
| 16 | 10, 15, 15, 45 | 35, 35, 40, 45 | B | B | Agree |
| 17 | 10, 10, 10, 10, 10, 10, 40 | 30, 30, 30, 30, 30, 30, 35 | B | B | Agree |

## Would another rule do better?

| Rule | Round 1 | Round 2 | Round 3 | Disagrees on |
|---|---|---|---|---|
| **App rule** | 7 of 7 | 6 of 6 | 5 of 5 | - |
| App rule without the majority check | 7 of 7 | 5 of 6 | 4 of 5 | 12, 15 |
| First rule, 5 min allowance | 5 of 7 | 3 of 6 | 3 of 5 | 1, 5b, 7, 8, 12, 13, 15 |
| First rule, 4 min allowance | 6 of 7 | 3 of 6 | 3 of 5 | 1, 7, 8, 12, 13, 15 |
| First rule, 3 min allowance | 7 of 7 | 1 of 6 | 4 of 5 | 7, 8, 9, 10, 12, 15 |
| Shortest longest trip only | 6 of 7 | 3 of 6 | 3 of 5 | 5, 9, 10, 11, 14, 16 |
| Nobody travels more than 15 min extra | 4 of 7 | 3 of 6 | 2 of 5 | 2, 5, 6, 9, 10, 11, 14, 16, 17 |
| Lowest total time | 3 of 7 | 3 of 6 | 2 of 5 | 2, 3, 5, 6, 9, 10, 11, 14, 16, 17 |

The app rule was written after rounds 1 and 2, and before round 3. Round 3 is its only fair test so far.
Every answer comes from one person.

## Are our rough estimates right?

Estimates only choose which spots to ask Google about. Google's times decide the winner.

| Trip | Way | Expected | Estimate | Result |
|---|---|---|---|---|
| Kips Bay to Williamsburg | Subway | 15 to 25 | 18 | OK |
| Kips Bay to Williamsburg | Car/Uber | 30 to 40 | 19 | **11 min too short** |
| Kips Bay to Union Square | Subway | 7 to 13 | 12 | OK |
| Kips Bay to Union Square | Walking | 17 to 23 | 17 | OK |
| Kips Bay to East Village | Subway | 12 to 18 | 13 | OK |
| Kips Bay to East Village | Walking | 30 to 35 | 24 | **6 min too short** |
| Kips Bay to Chelsea | Subway | 20 to 25 | 14 | **6 min too short** |
| Kips Bay to Chelsea | Walking | 42 to 48 | 28 | **14 min too short** |
| Kips Bay to Midtown | Subway | 7 to 13 | 13 | OK |
| Kips Bay to Midtown | Walking | 15 to 20 | 23 | **3 min too long** |

5 of 10 trips fit.

## Does checking only some of the spots miss a better one?

A simulation with 2,000 made-up groups of 2 to 5. It assumes each person's trips out of their borough are all too fast or too slow by up to 25% or 40%, with smaller random errors on top. It is not proof. The private check page compares real Google times.

| Spots checked | People a month | Times off by | Longest trip no longer | Over 5 min longer |
|---|---|---|---|---|
| 8 | 618 | 25% | 90% | 4% |
| 8 | 618 | 40% | 78% | 11% |
| 12 | 412 | 25% | 95% | 2% |
| 12 | 412 | 40% | 86% | 6% |
| 15 | 330 | 25% | 98% | 1% |
| 15 | 330 | 40% | 91% | 4% |
