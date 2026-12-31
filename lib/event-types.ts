import type { NeighborhoodId } from "./neighborhoods.ts";
import type { Mode, Trip } from "./travel.ts";

/** What the browser is allowed to see. Never includes an exact location. */
export type PersonView = {
  id: string;
  name: string;
  neighborhood: NeighborhoodId;
  mode: Mode;
  /** picked: chose from the list. phone: shared a location. expired: shared one, since deleted. */
  start: "picked" | "phone" | "expired";
};

export type EventView = {
  code: string;
  organizer: string;
  size: number;
  /** New York time, like "2027-01-08T19:00". */
  meetAt: string;
  people: PersonView[];
  result: { spot: NeighborhoodId; reason: string; foundBy: string; counted: string[] } | null;
  you: { id: string; organizer: boolean; joined: boolean; canFind: boolean; answered: boolean } | null;
};

/** Saved on the phone. Proves which person in the event this is. */
export type Member = { id: string; token: string };

/** Shown only to the person who found the midpoint, and never saved. */
export type Times = { reason: string; trips: ({ id: string } & Trip)[] };
