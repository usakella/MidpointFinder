"use client";

import { useState } from "react";
import { claimPerson } from "@/lib/client";
import type { EventView, Member } from "@/lib/event-types";

/** For a friend who opens the link after the organizer already added them. Shows nothing if there's nobody to be. */
export function Claim({ event, onChange }: { event: EventView; onChange: (event: EventView, member: Member) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = event.people.filter((p) => p.unclaimed);
  if (event.you || waiting.length === 0) return null;

  async function claim(id: string) {
    setBusy(true);
    setError(null);
    try {
      const { event: next, member } = await claimPerson(event.code, id);
      onChange(next, member);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="card stack-small" aria-labelledby="claim">
      <h2 id="claim">Is one of these you?</h2>
      <p>{event.organizer} already added {waiting.length === 1 ? "this person" : "these people"}. Tap your name to join in from this phone.</p>
      {waiting.map((p) => (
        <button key={p.id} className="button" disabled={busy} onClick={() => claim(p.id)}>I&rsquo;m {p.name}</button>
      ))}
      <p className="hint">Only tap your own name. It can&rsquo;t be undone.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
