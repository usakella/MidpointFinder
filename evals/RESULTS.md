# Eval results

Made by `npm run eval`. Don't edit this file by hand.

## Is the rule fair?

| Case | Spot A | Spot B | Person picked | App picks | Result |
|---|---|---|---|---|---|
| 1 | 15, 25 | 28, 29 | A | B | **Disagree** |
| 2 | 10, 10, 10, 40 | 30, 30, 30, 35 | B | B | Agree |
| 3 | 25, 32 | 30, 31 | B | B | Agree |
| 4 | 20, 35 | 41, 41 | A | A | Agree |
| 5 | 15, 20, 30 | 25, 25, 33 | B | B | Agree |
| 5b | 15, 20, 30 | 25, 25, 35 | A | B | **Disagree** |
| 6 | 10, 45 | 40, 41 | B | B | Agree |

## Would another rule do better?

| Rule | Tuning cases | Held-back cases | Disagrees on |
|---|---|---|---|
| Current rule (5 min allowance) | 5 of 7 | none yet | 1, 5b |
| 4 min allowance | 6 of 7 | none yet | 1 |
| 3 min allowance | 7 of 7 | none yet | - |
| 2 min allowance | 6 of 7 | none yet | 5 |
| No allowance (shortest longest trip only) | 6 of 7 | none yet | 5 |
| 5 min allowance, but never slower for everyone | 6 of 7 | none yet | 5 |
| Lowest total time | 3 of 7 | none yet | 2, 3, 5, 6 |

## Are the sample travel times right?

| Trip | Way | Expected | Sample | Result |
|---|---|---|---|---|
| Kips Bay to Williamsburg | Subway | 15 to 25 | 28 | **3 min too long** |
| Kips Bay to Williamsburg | Car/Uber | 30 to 40 | 23 | **7 min too short** |
| Kips Bay to Union Square | Subway | 7 to 13 | 10 | OK |
| Kips Bay to Union Square | Walking | 17 to 23 | 17 | OK |
| Kips Bay to East Village | Subway | 12 to 18 | 16 | OK |
| Kips Bay to East Village | Walking | 30 to 35 | 24 | **6 min too short** |
| Kips Bay to Chelsea | Subway | 20 to 25 | 20 | OK |
| Kips Bay to Chelsea | Walking | 42 to 48 | 28 | **14 min too short** |
| Kips Bay to Midtown | Subway | 7 to 13 | 17 | **4 min too long** |
| Kips Bay to Midtown | Walking | 15 to 20 | 23 | **3 min too long** |

4 of 10 trips fit.
