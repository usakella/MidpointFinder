import type { NeighborhoodId, SpotId } from "./neighborhoods.ts";
import type { Mode, Trip } from "./travel.ts";

/** What the browser is allowed to see. Never includes an exact location. */
export type PersonView = {
  id: string;
  name: string;
  neighborhood: NeighborhoodId;
  mode: Mode;
  /** picked: chose from the list. phone: shared a location. expired: shared one, since deleted. */
  start: "picked" | "phone" | "expired";
  /** The organizer added them, and nobody has opened the link and said "that's me" yet. */
  unclaimed: boolean;
};

export type EventView = {
  code: string;
  organizer: string;
  size: number;
  /** New York time, like "2027-01-08T19:00". */
  meetAt: string;
  people: PersonView[];
  result: { spot: SpotId; reason: string; foundBy: string; counted: string[] } | null;
  /** Null when ideas are switched off, or before there's a midpoint. */
  ideas: IdeasView | null;
  you: { id: string; organizer: boolean; joined: boolean; canFind: boolean; answered: boolean } | null;
};

export const WANTS = ["Food", "Drinks", "Coffee", "Something active", "Culture"] as const;

export type IdeaOption = { name: string; url: string; kind: string; why: string };
export type IdeasView = {
  /** What each person said they're up for. */
  answers: { id: string; wants: string[]; note: string }[];
  /** The latest list, or null before the first one. */
  latest: {
    round: number;
    suitsEveryone: boolean;
    intro: string;
    options: IdeaOption[];
    /** What someone asked to change, if this list answers that. */
    change?: { by: string; text: string };
  } | null;
  /** For each option in the latest list, the people who'd be happy with it. */
  votes: string[][];
  roundsLeft: number;
  finding: boolean;
};

/** Saved on the phone. Proves which person in the event this is. */
export type Member = { id: string; token: string };

/** Shown until someone leaves the page, and never saved. Everyone's phone asks for its own. */
export type Times = { reason: string; trips: ({ id: string } & Trip)[] };
