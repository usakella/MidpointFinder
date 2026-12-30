"use client";

import { useState } from "react";
import { MODE_LABELS } from "@/lib/format";
import { getNeighborhood, type NeighborhoodId } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { addPerson, determineMidpoint, removePerson, type MeetupEvent, type View } from "@/lib/store";
import type { Mode } from "@/lib/travel";
import { ModePicker, NeighborhoodOptions, TripForm } from "./TripForm";

export function Lobby({ event, view, live }: { event: MeetupEvent; view: View; live: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function calculate() {
    setBusy(true);
    setError(null);
    setError(await determineMidpoint());
    setBusy(false);
  }

  const isOrganizer = view === "organizer";
  const joined = event.people.length;
  const full = joined >= event.size;
  const hasAdded = event.people.some((p) => p.role === view);

  return (
    <div className="stack">
      <h1>{isOrganizer ? "Gather your group" : `${event.organizer} wants to meet up`}</h1>
      <p>Meeting {formatMeetingTime(event.meetAt)}</p>

      {isOrganizer && <ShareLink code={event.code} />}

      <section className="stack-small" aria-labelledby="joined">
        <h2 id="joined" aria-live="polite">{joined} of {event.size} joined</h2>
        {joined === 0 ? (
          <p className="hint">Nobody has added a trip yet.</p>
        ) : (
          <ul className="people">
            {event.people.map((p) => (
              <li key={p.id}>
                <i className={`dot ${p.mode}`} aria-hidden="true" />
                <span>
                  <strong>{p.name}{p.role === view ? " (you)" : ""}</strong>
                  <small>{getNeighborhood(p.from).name}, {MODE_LABELS[p.mode].toLowerCase()}</small>
                </span>
                {isOrganizer && (
                  <button className="text-button" onClick={() => removePerson(p.id)} aria-label={`Remove ${p.name}`}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {!hasAdded && !full && (
        <TripForm key={view} role={view} live={live} knownName={isOrganizer ? event.organizer : undefined} />
      )}
      {!hasAdded && full && (
        <p className="hint">This group is full. {isOrganizer ? "Remove someone to add your own trip." : ""}</p>
      )}

      {isOrganizer ? (
        <>
          <SampleFriends key={joined} event={event} full={full} />
          <div className="stack-small">
            <button className="button primary" disabled={joined < 2 || busy} onClick={calculate}>
              {busy ? "Comparing trips…" : "Determine the midpoint"}
            </button>
            {error && <p className="error" role="alert">{error}</p>}
            {joined < 2 && <p className="hint">You need at least two people to compare trips.</p>}
            {joined >= 2 && !full && !error && (
              <p className="hint">You can go ahead now. Anyone who hasn&rsquo;t joined won&rsquo;t be counted.</p>
            )}
          </div>
        </>
      ) : (
        <p className="hint">{event.organizer} will find the midpoint when the group is ready.</p>
      )}
    </div>
  );
}

function ShareLink({ code }: { code: string }) {
  const [status, setStatus] = useState("");
  const link = `${window.location.origin}/e/${code}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Link copied.");
    } catch {
      setStatus("Couldn't copy. Press and hold the link to copy it.");
    }
  }

  return (
    <section className="stack-small" aria-label="Share link">
      <div className="share">
        <code>{link}</code>
        <button className="button" onClick={copy}>Copy</button>
      </div>
      <p className="hint" role="status">
        {status} This link doesn&rsquo;t work for other people yet. Add sample friends below instead.
      </p>
    </section>
  );
}

const SUGGESTIONS: { name: string; from: NeighborhoodId; mode: Mode }[] = [
  { name: "Maya", from: "upper-west-side", mode: "subway" },
  { name: "Theo", from: "downtown-brooklyn", mode: "subway" },
  { name: "Priya", from: "long-island-city", mode: "car" },
  { name: "Sam", from: "east-village", mode: "walk" },
  { name: "Lena", from: "fidi", mode: "subway" },
  { name: "Omar", from: "upper-east-side", mode: "car" },
  { name: "Jo", from: "chelsea", mode: "walk" },
];

function SampleFriends({ event, full }: { event: MeetupEvent; full: boolean }) {
  const next = SUGGESTIONS.find((s) => !event.people.some((p) => p.name === s.name)) ?? SUGGESTIONS[0];
  const [name, setName] = useState(next.name);
  const [from, setFrom] = useState<NeighborhoodId>(next.from);
  const [mode, setMode] = useState<Mode>(next.mode);

  return (
    <form
      className="testing stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) addPerson({ name: name.trim(), from, mode, role: "sample" });
      }}
    >
      <div>
        <h2>Add a sample friend</h2>
        <p className="hint">Testing tool. Stands in for friends joining from their own phones.</p>
      </div>
      {full ? (
        <p>Your group of {event.size} is full. Remove someone to try a different friend.</p>
      ) : (
        <>
          <div className="pair">
            <label className="field">
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="off" />
            </label>
            <label className="field">
              Neighborhood
              <select value={from} onChange={(e) => setFrom(e.target.value as NeighborhoodId)}>
                <NeighborhoodOptions />
              </select>
            </label>
          </div>
          <ModePicker mode={mode} onChange={setMode} name="sample-mode" legend="How are they getting there?" />
          <button className="button" disabled={!name.trim()}>Add sample friend</button>
        </>
      )}
    </form>
  );
}
