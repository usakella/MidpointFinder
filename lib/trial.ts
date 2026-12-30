import type { NeighborhoodId } from "./neighborhoods.ts";
import type { Mode } from "./travel.ts";

/** Ten trips for comparing Google's times with the sample guesses. */
export const TRIAL_TRIPS: { from: NeighborhoodId; to: NeighborhoodId; mode: Mode }[] = [
  { from: "williamsburg", to: "midtown", mode: "subway" },
  { from: "downtown-brooklyn", to: "west-village", mode: "subway" },
  { from: "upper-west-side", to: "upper-east-side", mode: "subway" },
  { from: "long-island-city", to: "east-village", mode: "subway" },
  { from: "fidi", to: "hells-kitchen", mode: "subway" },
  { from: "williamsburg", to: "hudson-yards", mode: "car" },
  { from: "upper-east-side", to: "soho", mode: "car" },
  { from: "long-island-city", to: "midtown", mode: "car" },
  { from: "east-village", to: "west-village", mode: "walk" },
  { from: "chelsea", to: "midtown", mode: "walk" },
];
