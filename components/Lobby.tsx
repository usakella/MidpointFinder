"use client";

import { useState } from "react";
import { MODE_LABELS } from "@/lib/format";
import { getNeighborhood, type NeighborhoodId } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { addPerson, determineMidpoint, removePerson, type MeetupEvent } from "@/lib/store";
import type { Mode } from "@/lib/travel";
import { Badge } from "./Lines";
import { ModePicker, NeighborhoodOptions, TripForm } from "./TripForm";

export function Lobby({ event, live }: { event: MeetupEvent; live: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The name typed into the sample friend form but not added yet. */
  const [draft, setDraft] = useState("");

  async function calculate() {
    setBusy(true);
    setError(null);
    setError(await determineMidpoint());
    setBusy(false);
  }

  const joined = event.people.length;
  const missing = event.size - joined;
  const full = missing <= 0;
  const organizerAdded = event.people.some((p) => p.role === "organizer");
  const ready = organizerAdded && joined >= 2;

  return (
    <div className="stack">
      <h1>Gather your group</h1>
      <p>Meeting {formatMeetingTime(event.meetAt)}</p>

      <ShareLink code={event.code} />

      <section className="stack-small" aria-labelledby="joined">
        <h2 id="joined" aria-live="polite">{joined} of {event.size} joined</h2>
        {joined === 0 ? (
          <p className="hint">Nobody has added a trip yet.</p>
        ) : (
          <ul className="people">
            {event.people.map((p, i) => (
              <li key={p.id}>
                <Badge name={p.name} index={i} />
                <span>
                  <strong>{p.name}{p.role === "organizer" ? " (you)" : ""}</strong>
                  <small>{getNeighborhood(p.from).name}, {MODE_LABELS[p.mode].toLowerCase()}</small>
                </span>
                <button className="text-button" onClick={() => removePerson(p.id)} aria-label={`Remove ${p.name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!organizerAdded &&
        (full ? (
          <p className="hint">This group is full. Remove someone to add your own trip.</p>
        ) : (
          <TripForm name={event.organizer} live={live} />
        ))}

      <SampleFriends key={joined} event={event} full={full} onDraft={setDraft} />

      <div className="stack-small">
        <button className="button primary" disabled={!ready || busy} onClick={calculate}>
          {busy ? "Comparing trips…" : "Determine the midpoint"}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
        {!organizerAdded && <p className="hint">{event.organizer}, add your own trip first so you&rsquo;re counted.</p>}
        {organizerAdded && joined < 2 && <p className="hint">You need at least two people to compare trips.</p>}
        {ready && !full && !error && (
          <p className="hint">
            This will count {joined} of {event.size} people.{" "}
            {draft ? `${draft} isn't added yet. Tap "Add sample friend" to count them.` : "Anyone who hasn't joined is left out."}
          </p>
        )}
      </div>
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

function SampleFriends({ event, full, onDraft }: { event: MeetupEvent; full: boolean; onDraft: (name: string) => void }) {
  const next = SUGGESTIONS.find((s) => !event.people.some((p) => p.name === s.name)) ?? SUGGESTIONS[0];
  const [name, setName] = useState(next.name);
  const [from, setFrom] = useState<NeighborhoodId>(next.from);
  const [mode, setMode] = useState<Mode>(next.mode);

  return (
    <form
      className="testing stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        addPerson({ name: name.trim(), from, mode, role: "sample" });
        onDraft("");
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
              <input value={name} onChange={(e) => {
                  setName(e.target.value);
                  onDraft(e.target.value.trim());
                }}
                required
                maxLength={30}
                autoComplete="off"
              />
            </label>
            <label className="field">
              Neighborhood
              <select value={from} onChange={(e) => {
                  setFrom(e.target.value as NeighborhoodId);
                  onDraft(name.trim());
                }}>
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
