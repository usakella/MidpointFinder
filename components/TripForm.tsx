"use client";

import { useId, useState } from "react";
import { joinEvent } from "@/lib/client";
import type { EventView, Member, PersonView } from "@/lib/event-types";
import { MODE_LABELS } from "@/lib/format";
import { getNeighborhood, searchNeighborhoods, type NeighborhoodId } from "@/lib/neighborhoods";
import { blurPoint, nearestNeighborhood, type Point } from "@/lib/start";
import { MODES, type Mode } from "@/lib/travel";

type Joined = (event: EventView, member: Member | null) => void;

function ModePicker({ mode, onChange, legend }: { mode: Mode; onChange: (m: Mode) => void; legend: string }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="modes">
        {MODES.map((m) => (
          <label key={m} className="mode-option">
            <input type="radio" name="mode" checked={mode === m} onChange={() => onChange(m)} />
            <span>{MODE_LABELS[m]}</span>
          </label>
        ))}
      </div>
      <p className="hint">Subway includes the PATH train to New Jersey.</p>
    </fieldset>
  );
}

/** Type a few letters, then tap a match. There are too many neighborhoods for a dropdown. */
function NeighborhoodPicker({ label, value, onChange }: {
  label: string;
  value: NeighborhoodId | "";
  onChange: (id: NeighborhoodId | "") => void;
}) {
  const [typed, setTyped] = useState("");
  const id = useId();
  if (value) {
    const { name, borough } = getNeighborhood(value);
    return (
      <div className="chosen">
        <p role="status"><strong>{name}</strong><small>{borough}</small></p>
        <button type="button" className="text-button" aria-label="Change neighborhood" onClick={() => onChange("")}>Change</button>
      </div>
    );
  }
  const matches = searchNeighborhoods(typed);
  const pick = (chosen: NeighborhoodId) => {
    setTyped("");
    onChange(chosen);
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="search"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (matches[0]) pick(matches[0].id);
        }}
        placeholder="Start typing, like Astoria"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
      <div role="status">
        {typed.trim() !== "" && matches.length === 0 && (
          <p className="hint">No match. Try a nearby neighborhood or your borough.</p>
        )}
      </div>
      {matches.length > 0 && (
        <ul className="matches" aria-label="Matching neighborhoods">
          {matches.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => pick(n.id)}>{n.name} <small>{n.borough}</small></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PICK_INSTEAD = "Search for a neighborhood instead.";

/** Asks the phone for its location. The browser shows its own permission question. */
function askPhone(): Promise<Point> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error(`This browser can't share a location. ${PICK_INSTEAD}`));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (problem) =>
        reject(new Error(
          problem.code === problem.PERMISSION_DENIED
            ? `Location is turned off for this site. ${PICK_INSTEAD}`
            : `We couldn't get your location. ${PICK_INSTEAD}`,
        )),
      { timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

/** Where someone adds or changes their own trip. */
export function TripForm({ code, name: knownName, trip, live, onJoined, onCancel }: {
  code: string;
  /** The organizer already gave their name. */
  name?: string;
  /** Their current trip, when changing it. */
  trip?: PersonView;
  live: boolean;
  onJoined: Joined;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(trip?.name ?? knownName ?? "");
  const [neighborhood, setNeighborhood] = useState<NeighborhoodId | "">(trip?.start === "picked" ? trip.neighborhood : "");
  const [point, setPoint] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationProblem, setLocationProblem] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(trip?.mode ?? "subway");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const near = point && nearestNeighborhood(point);
  const ready = name.trim() !== "" && (point !== null || neighborhood !== "") && !busy && !locating;

  async function useLocation() {
    setLocating(true);
    setLocationProblem(null);
    try {
      const found = blurPoint(await askPhone());
      if (nearestNeighborhood(found)) {
        setPoint(found);
        setNeighborhood("");
      } else {
        setLocationProblem(`You look too far from New York City for this version. ${PICK_INSTEAD}`);
      }
    } catch (e) {
      setLocationProblem((e as Error).message);
    }
    setLocating(false);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const { event, member } = await joinEvent(code, { name, mode, ...(point ? { point } : { neighborhood }) });
      onJoined(event, member);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void submit();
      }}
    >
      <h2>{trip ? "Change your trip" : "Add your trip"}</h2>
      {!knownName && (
        <label className="field">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="given-name" />
        </label>
      )}
      <fieldset>
        <legend>Where are you starting from?</legend>
        <p className="hint">
          Friends only see your neighborhood, and we {live && "send your location to Google Maps for travel times, then "}
          delete it once the midpoint is found, or within 24 hours.
        </p>
        <button type="button" className="button" onClick={useLocation} disabled={locating}>
          {locating ? "Finding you…" : "Use my location"}
        </button>
        <div role="status">
          {near && <p className="success">Got it. Friends will see &ldquo;near {getNeighborhood(near).name}&rdquo;.</p>}
          {locationProblem && <p className="error">{locationProblem}</p>}
        </div>
        <NeighborhoodPicker
          label="Or search for a neighborhood"
          value={neighborhood}
          onChange={(id) => {
            setNeighborhood(id);
            setPoint(null);
            setLocationProblem(null);
          }}
        />
        <p className="hint">Your location is where you are right now. Leaving from somewhere else? Search for it.</p>
      </fieldset>
      <ModePicker mode={mode} onChange={setMode} legend="How are you getting there?" />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={!ready}>
        {busy ? "Saving…" : trip ? "Save my trip" : "Add my trip"}
      </button>
      {onCancel && <button type="button" className="text-button" onClick={onCancel}>Keep it as it is</button>}
    </form>
  );
}

/** For friends who won't open the link. */
export function AddSomeoneForm({ code, onJoined, onDraft }: { code: string; onJoined: Joined; onDraft: (name: string) => void }) {
  const [name, setName] = useState("");
  const [neighborhood, setNeighborhood] = useState<NeighborhoodId | "">("");
  const [mode, setMode] = useState<Mode>("subway");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const { event } = await joinEvent(code, { name, mode, neighborhood, forSomeoneElse: true });
      setName("");
      setNeighborhood("");
      setMode("subway");
      onDraft("");
      onJoined(event, null);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <details className="card">
      <summary>Add someone yourself</summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && neighborhood) void submit();
        }}
      >
        <p className="hint">For a friend who can&rsquo;t open the link.</p>
        <div className="pair">
          <label className="field">
            Their name
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                onDraft(e.target.value.trim());
              }}
              required
              maxLength={30}
              autoComplete="off"
            />
          </label>
          <NeighborhoodPicker label="Their neighborhood" value={neighborhood} onChange={setNeighborhood} />
        </div>
        <ModePicker mode={mode} onChange={setMode} legend="How are they getting there?" />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy || !name.trim() || !neighborhood}>{busy ? "Adding…" : "Add them"}</button>
      </form>
    </details>
  );
}
