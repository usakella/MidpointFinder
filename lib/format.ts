import type { Mode } from "./travel.ts";

/** Nearest 5 minutes, never less than 5. */
export const roundMinutes = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

/** Nearest half mile, never less than half. */
export const roundMiles = (miles: number) => Math.max(0.5, Math.round(miles * 2) / 2);

export function formatMinutes(minutes: number): string {
  return `about ${roundMinutes(minutes)} min`;
}

export function formatMiles(miles: number): string {
  return `about ${roundMiles(miles)} mi`;
}

export const MODE_LABELS: Record<Mode, string> = {
  subway: "Subway",
  "subway-bus": "Subway + bus",
  car: "Car/Uber",
  walk: "Walking",
};
