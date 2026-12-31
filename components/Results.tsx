"use client";

import { useState } from "react";
import { sendFeedback } from "@/lib/client";
import type { EventView, Times } from "@/lib/event-types";
import { MODE_LABELS, formatMiles, formatMinutes } from "@/lib/format";
import { getNeighborhood, type NeighborhoodId } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { SEARCHES, routeLink, searchLink } from "@/lib/places";
import { Badge, Lines } from "./Lines";
import { NeighborhoodPicker } from "./TripForm";

export function Results({ event, result, times, live }: {
  event: EventView;
  result: NonNullable<EventView["result"]>;
  /** Only for the person who found the midpoint, until they leave the page. */
  times: Times | null;
  live: boolean;
}) {
  const spot = getNeighborhood(result.spot).name;
  const people = event.people.filter((p) => result.counted.includes(p.id));
  const me = people.find((p) => p.id === event.you?.id);
  const tripOf = (id: string) => times?.trips.find((t) => t.id === id);
  const longest = Math.max(1, ...(times?.trips.map((t) => t.minutes) ?? []));

  return (
    <div className="stack">
      <section className="sign">
        <p>Your midpoint is</p>
        <h1>{spot}</h1>
        <p>{formatMeetingTime(event.meetAt)}</p>
        <Lines count={people.length} />
      </section>
      <p className="lead">{times?.reason ?? result.reason}</p>
      {me && (
        <a className="button primary" href={routeLink(result.spot, me.mode)} target="_blank" rel="noopener noreferrer">
          See my route in Google Maps
        </a>
      )}

      <section className="stack-small" aria-labelledby="trips">
        <h2 id="trips">{people.length < event.size ? `Trips for ${people.length} of ${event.size} people` : "Everyone’s trip"}</h2>
        <ul className="trips">
          {people.map((p, i) => {
            const trip = tripOf(p.id);
            return (
              <li key={p.id}>
                <Badge name={p.name} index={i} />
                <div>
                  <div className="trip-name">
                    <strong>{p.name}{p.id === me?.id ? " (you)" : ""}</strong>
                    {trip && <strong>{formatMinutes(trip.minutes)}</strong>}
                  </div>
                  {trip && <div className={`line person-${i}`} style={{ width: `${(trip.minutes / longest) * 100}%` }} aria-hidden="true" />}
                  <p>
                    {getNeighborhood(p.neighborhood).name}, {MODE_LABELS[p.mode].toLowerCase()}
                    {trip && `, ${formatMiles(trip.miles)}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="hint">
          {times ? (
            <>
              Only you can see these times, and they disappear when you leave this page.{" "}
              {live ? <>They&rsquo;re from <span translate="no">Google Maps</span>, rounded to 5 minutes and half a mile.</> : "They're made-up sample times."}
            </>
          ) : (
            `${result.foundBy} found this midpoint. Travel times were shown once and aren't saved.`
          )}
        </p>
      </section>

      <section className="stack-small" aria-labelledby="activity">
        <h2 id="activity">What are you looking to do in this area?</h2>
        <div className="activities">
          {SEARCHES.map((s) => (
            <a
              key={s.id}
              className={`button activity-${s.id}`}
              href={searchLink(result.spot, s.what)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.label}
            </a>
          ))}
        </div>
        <p className="hint">Opens a Google Maps search in {spot}.</p>
      </section>

      {me && <FairnessQuestion code={event.code} spot={result.spot} answered={event.you?.answered ?? false} />}
    </div>
  );
}

function FairnessQuestion({ code, spot, answered }: { code: string; spot: NeighborhoodId; answered: boolean }) {
  const [step, setStep] = useState<"fair" | "better" | "thanks">(answered ? "thanks" : "fair");
  const [better, setBetter] = useState<NeighborhoodId | "">("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function send(answer: Parameters<typeof sendFeedback>[1], next: typeof step) {
    setBusy(true);
    setFailed(false);
    try {
      await sendFeedback(code, answer);
      setStep(next);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <section className="card stack-small" aria-labelledby="fair">
      <h2 id="fair">Does this spot feel fair?</h2>
      {step === "fair" && (
        <>
          <div className="pair-tight">
            <button className="button" disabled={busy} onClick={() => send({ fair: true }, "thanks")}>Yes</button>
            <button className="button" disabled={busy} onClick={() => send({ fair: false }, "better")}>No</button>
          </div>
          <p className="hint">Saved without your name or where anyone started.</p>
        </>
      )}
      {step === "better" && (
        <form
          className="stack-small"
          onSubmit={(e) => {
            e.preventDefault();
            if (better) void send({ better }, "thanks");
          }}
        >
          <p role="status">Thanks, that&rsquo;s saved.</p>
          <NeighborhoodPicker label="Where would have been better? (optional)" value={better} onChange={setBetter} except={spot} />
          <div className="pair-tight">
            <button className="button" disabled={busy || !better}>Send</button>
            <button type="button" className="button" disabled={busy} onClick={() => setStep("thanks")}>Skip</button>
          </div>
        </form>
      )}
      {step === "thanks" && <p role="status">Thanks. Your answer helps us pick better spots.</p>}
      {failed && <p className="error" role="alert">That didn&rsquo;t send. Please try again.</p>}
    </section>
  );
}
