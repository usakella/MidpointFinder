"use client";

import { useState } from "react";
import { NEIGHBORHOODS, getNeighborhood, type NeighborhoodId } from "@/lib/neighborhoods";
import { MODE_LABELS } from "@/lib/format";
import { addPerson } from "@/lib/store";
import type { Mode } from "@/lib/travel";

const MODES = Object.keys(MODE_LABELS) as Mode[];

export function ModePicker({ mode, onChange, name, legend }: { mode: Mode; onChange: (m: Mode) => void; name: string; legend: string }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="modes">
        {MODES.map((m) => (
          <label key={m} className="mode-option">
            <input type="radio" name={name} checked={mode === m} onChange={() => onChange(m)} />
            <span><i className={`dot ${m}`} aria-hidden="true" />{MODE_LABELS[m]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NeighborhoodOptions() {
  return NEIGHBORHOODS.map((n) => <option key={n.id} value={n.id}>{n.name}</option>);
}

/** How the organizer and a friend each add their own trip. */
export function TripForm({ role, knownName, live }: { role: "organizer" | "friend"; knownName?: string; live: boolean }) {
  const [name, setName] = useState(knownName ?? "");
  const [from, setFrom] = useState<NeighborhoodId | "">("");
  const [located, setLocated] = useState(false);
  const [mode, setMode] = useState<Mode>("subway");
  const ready = name.trim() !== "" && from !== "";

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (from !== "" && name.trim()) addPerson({ name: name.trim(), from, mode, role });
      }}
    >
      <h2>Add your trip</h2>
      {!knownName && (
        <label className="field">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="given-name" />
        </label>
      )}
      <fieldset>
        <legend>Where are you starting from?</legend>
        <p className="hint">
          Friends in this event can see your neighborhood, {live && "we send your starting point to Google Maps to get travel times, "}
          and we delete your exact location once the midpoint is found, or 2 hours after the event
          starts if it never is.
        </p>
        <button
          type="button"
          className="button"
          onClick={() => {
            // Sample only: the real version will ask the phone for its location here.
            setFrom(role === "organizer" ? "williamsburg" : "upper-west-side");
            setLocated(true);
          }}
        >
          Use my location
        </button>
        {located && from !== "" && (
          <p className="hint" role="status">
            Sample location filled in: {getNeighborhood(from).name}. Your phone wasn&rsquo;t asked.
          </p>
        )}
        <label className="field">
          Or pick a neighborhood
          <select
            value={from}
            onChange={(e) => {
              setFrom(e.target.value as NeighborhoodId);
              setLocated(false);
            }}
            required
          >
            <option value="" disabled>Choose one</option>
            <NeighborhoodOptions />
          </select>
        </label>
      </fieldset>
      <ModePicker mode={mode} onChange={setMode} name="my-mode" legend="How are you getting there?" />
      <button className="button primary" disabled={!ready}>
        {role === "organizer" ? "Add my trip" : "Join event"}
      </button>
    </form>
  );
}
