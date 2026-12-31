"use client";

import { useState } from "react";
import { MeetingTime } from "@/components/MeetingTime";
import { MODE_LABELS } from "@/lib/format";
import { getNeighborhood } from "@/lib/neighborhoods";
import { defaultMeetingTime, fromNewYork } from "@/lib/new-york-time";
import { getTrip } from "@/lib/travel";
import { TRIAL_TRIPS, expectedRange, missBy } from "@/lib/trial";
import { runTrial, type TrialResult } from "./actions";

export function Trial() {
  const [meetAt, setMeetAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrialResult | null>(null);

  async function run() {
    setBusy(true);
    try {
      const when = meetAt || defaultMeetingTime();
      setResult(await runTrial(fromNewYork(when).toISOString()));
    } catch {
      setResult({ ok: false, message: "The trial couldn't run. Please try again." });
    }
    setBusy(false);
  }

  return (
    <>
      <div className="stack-small">
        <h1>Travel time trial</h1>
        <p className="lead">Compare Google Maps with the times you expect for trips you know.</p>
        <p className="hint">Each run uses {TRIAL_TRIPS.length} of the month&rsquo;s 4,950 free lookups. A person in a real event uses 15 or 16.</p>
      </div>
      <MeetingTime value={meetAt} onChange={setMeetAt} optional />
      <button className="button primary" onClick={run} disabled={busy}>
        {busy ? "Asking Google Maps…" : "Run the trial"}
      </button>
      <div role="status">{result && !result.ok && <p className="error">{result.message}</p>}</div>
      <div>
        <ul className="people">
          {TRIAL_TRIPS.map((t, i) => {
            const real = result?.ok ? result.trips[i] : undefined;
            const [low, high] = expectedRange(t.expected);
            const miss = real ? missBy(real.minutes, t.expected) : 0;
            return (
              <li key={i}>
                <i className={`dot ${t.mode}`} aria-hidden="true" />
                <span>
                  <strong>{getNeighborhood(t.from).name} to {getNeighborhood(t.to).name}</strong>
                  <small>
                    {MODE_LABELS[t.mode]}. You expect {low} to {high} min. Our guess: {getTrip(t.from, t.to, t.mode).minutes}.
                    {real !== undefined && ` Google Maps: ${real ? `${real.minutes} min` : "no route"}.`}
                  </small>
                  {real && (
                    <small>{miss === 0 ? "Fits what you expect" : `${Math.abs(miss)} min too ${miss > 0 ? "long" : "short"}`}</small>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
