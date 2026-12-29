import { useSyncExternalStore } from "react";
import type { Metric } from "./fairness.ts";
import { explain, findMidpoint } from "./midpoint.ts";
import type { NeighborhoodId } from "./neighborhoods.ts";
import type { Activity } from "./places.ts";
import type { Mode, Trip } from "./travel.ts";

/**
 * The whole event lives in this browser tab. There is no server yet.
 * It survives a refresh and disappears when the tab is closed.
 */

export type Person = {
  id: string;
  name: string;
  from: NeighborhoodId;
  mode: Mode;
  role: "organizer" | "friend" | "sample";
};

export type Result = {
  spot: NeighborhoodId;
  reason: string;
  trips: ({ personId: string; name: string; mode: Mode } & Trip)[];
};

export type MeetupEvent = {
  code: string;
  organizer: string;
  size: number;
  metric: Metric;
  people: Person[];
  result: Result | null;
  activity: Activity | null;
};

export type View = "organizer" | "friend";
export type AppState = { screen: "home" | "create" | "event"; view: View; event: MeetupEvent | null };

const KEY = "midpoint-finder-sample-event-v1";
const START: AppState = { screen: "home", view: "organizer", event: null };

let state: AppState | null = null;
const listeners = new Set<() => void>();

function read(): AppState {
  if (state) return state;
  try {
    const saved = sessionStorage.getItem(KEY);
    state = saved ? (JSON.parse(saved) as AppState) : START;
  } catch {
    state = START;
  }
  return state;
}

function write(next: AppState) {
  state = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Some private browsing modes block storage. The app still works until a refresh.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** Null while the page is first loading, before the browser's saved event is read. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

const newId = () => Math.random().toString(36).slice(2, 8);

function updateEvent(change: (event: MeetupEvent) => MeetupEvent) {
  const current = read();
  if (current.event) write({ ...current, event: change(current.event) });
}

export function goToCreate() {
  write({ screen: "create", view: "organizer", event: null });
}

export function goHome() {
  write(START);
}

export function createEvent(organizer: string, size: number, metric: Metric) {
  write({
    screen: "event",
    view: "organizer",
    event: { code: newId(), organizer, size, metric, people: [], result: null, activity: null },
  });
}

export function setView(view: View) {
  write({ ...read(), view });
}

export function addPerson(person: Omit<Person, "id">) {
  updateEvent((e) =>
    e.result || e.people.length >= e.size
      ? e
      : { ...e, people: [...e.people, { ...person, id: newId() }] },
  );
}

export function removePerson(id: string) {
  updateEvent((e) => (e.result ? e : { ...e, people: e.people.filter((p) => p.id !== id) }));
}

export function determineMidpoint() {
  updateEvent((e) => {
    if (e.people.length < 2) return e;
    const winner = findMidpoint(e.people, e.metric);
    return {
      ...e,
      activity: null,
      result: {
        spot: winner.spot,
        reason: explain(winner, e.metric),
        trips: e.people.map((p, i) => ({
          personId: p.id,
          name: p.name,
          mode: p.mode,
          ...winner.trips[i],
        })),
      },
    };
  });
}

/** Testing tool. Real events will lock once the midpoint is shown. */
export function reopenSampleGroup() {
  updateEvent((e) => ({ ...e, result: null, activity: null }));
}

export function chooseActivity(activity: Activity) {
  updateEvent((e) => ({ ...e, activity }));
}
