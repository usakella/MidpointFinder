/**
 * Meeting times are always New York time, whatever the phone is set to.
 * They are kept as typed, like "2027-01-08T19:00".
 */

/** What a clock in New York shows at this moment. */
export function toNewYork(moment: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(moment);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** The moment when a clock in New York shows this time. */
export function fromNewYork(clock: string): Date {
  const target = Date.parse(`${clock.slice(0, 16)}Z`);
  // Start by pretending it's UTC, then shift by how far off New York's clock is.
  let moment = target;
  for (let i = 0; i < 2; i++) moment += target - Date.parse(`${toNewYork(new Date(moment))}Z`);
  return new Date(moment);
}

/** 7 pm today in New York, or tomorrow if that's less than an hour away. */
export function defaultMeetingTime(now = new Date()): string {
  const today = `${toNewYork(now).slice(0, 10)}T19:00`;
  if (fromNewYork(today).getTime() - now.getTime() >= 3_600_000) return today;
  const tomorrow = new Date(Date.parse(`${today}Z`) + 86_400_000);
  return tomorrow.toISOString().slice(0, 16);
}

/** "2027-01-08T19:00" becomes "Fri, Jan 8 at 7:00 PM". */
export function formatMeetingTime(clock: string): string {
  const d = new Date(`${clock.slice(0, 16)}Z`);
  const day = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  return `${day} at ${d.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" })}`;
}
