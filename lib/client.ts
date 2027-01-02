import type { EventView, Member, Times } from "./event-types.ts";

/** How the browser talks to the server. */

export class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const memberKey = (code: string) => `midpoint-member:${code}`;
/** Used when the browser won't save anything, such as in some private windows. */
const remembered = new Map<string, Member>();

export function getMember(code: string): Member | null {
  try {
    const saved = localStorage.getItem(memberKey(code));
    if (saved) return JSON.parse(saved) as Member;
  } catch {}
  return remembered.get(code) ?? null;
}

export function saveMember(code: string, member: Member) {
  remembered.set(code, member);
  try {
    localStorage.setItem(memberKey(code), JSON.stringify(member));
  } catch {}
}

async function send<T>(path: string, code?: string, body?: object): Promise<T> {
  const member = code ? getMember(code) : null;
  let response: Response;
  try {
    response = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(member && { "x-member": `${member.id}.${member.token}` }),
      },
      body: body && JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new RequestError(0, "We can't reach the app. Check your connection and try again.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new RequestError(response.status, result.message ?? "Something went wrong. Please try again.");
  }
  return result as T;
}

const at = (code: string) => `/api/events/${encodeURIComponent(code)}`;

export const createEvent = (details: { name: string; size: number; meetAt: string }) =>
  send<{ code: string; member: Member }>("/api/events", undefined, details);
export const getEvent = (code: string) => send<EventView>(at(code), code);
export const joinEvent = (code: string, trip: object) =>
  send<{ event: EventView; member: Member | null }>(`${at(code)}/join`, code, trip);
export const removePerson = (code: string, id: string) =>
  send<{ event: EventView }>(`${at(code)}/remove`, code, { id });
export const findMidpoint = (code: string) =>
  send<{ event: EventView; times: Times | null }>(`${at(code)}/midpoint`, code, {});
export const claimPerson = (code: string, id: string) =>
  send<{ event: EventView; member: Member }>(`${at(code)}/claim`, code, { id });
export const getTimes = (code: string) => send<Times>(`${at(code)}/times`, code, {});
export const sendFeedback = (code: string, fair: boolean) => send<object>(`${at(code)}/feedback`, code, { fair });
export const sendWish = (code: string, wish: { wants: string[]; note: string }) => send<EventView>(`${at(code)}/wish`, code, wish);
export const getIdeas = (code: string, change?: string) => send<EventView>(`${at(code)}/ideas`, code, { change });
export const sendVotes = (code: string, round: number, picks: number[]) => send<EventView>(`${at(code)}/vote`, code, { round, picks });
export const getStatus = () => send<{ peopleLeft: number | null }>("/api/status");
