"use client";

import { useState } from "react";
import { sendFeedback } from "@/lib/client";
import type { EventView, Times } from "@/lib/event-types";
import { MODE_LABELS, formatMiles, formatMinutes } from "@/lib/format";
import { getNeighborhood } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { SEARCHES, routeLink, searchLink } from "@/lib/places";
import { Ideas } from "./Ideas";
import { Badge, Lines } from "./Lines";

export function Results({ event, result, times, live, onChange }: {
  event: EventView;
  result: NonNullable<EventView["result"]>;
  /** Only for the person who found the midpoint, until they leave the page. */
  times: Times | null;
  live: boolean;
  onChange: (event: EventView) => void;
}) {
  const spot = getNeighborhood(result.spot).name;
  const people = event.people.filter((p) => result.counted.includes(p.id));
  const me = people.find((p) => p.id === event.you?.id);
  const tripOf = (id: string) => times?.trips.find((t) => t.id === id);
  const longest = Math.max(1, ...(times?.trips.map((t) => t.minutes) ?? []));

  const searches = (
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
  );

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
        <a className="button primary" href={routeLink(result.spot, tripOf(me.id)?.onFoot ? "walk" : me.mode)} target="_blank" rel="noopener noreferrer">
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
                    {getNeighborhood(p.neighborhood).name}, {trip?.onFoot ? "quicker on foot" : MODE_LABELS[p.mode].toLowerCase()}
                    {trip && `, ${formatMiles(trip.miles)}`}
                  </p>
                  {trip?.withBus !== undefined && <p className="tip">Tip: subway + bus would take {formatMinutes(trip.withBus)}.</p>}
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

      {event.ideas ? (
        <Ideas event={event} ideas={event.ideas} me={me?.id ?? null} onChange={onChange} fallback={searches} />
      ) : (
        searches
      )}

      {me && <FairnessQuestion code={event.code} answered={event.you?.answered ?? false} />}
    </div>
  );
}

function FairnessQuestion({ code, answered }: { code: string; answered: boolean }) {
  const [state, setState] = useState<"asking" | "sending" | "thanks" | "failed">(answered ? "thanks" : "asking");

  async function send(fair: boolean) {
    setState("sending");
    try {
      await sendFeedback(code, fair);
      setState("thanks");
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="card stack-small" aria-labelledby="fair">
      <h2 id="fair">Does this spot feel fair?</h2>
      {state === "thanks" ? (
        <p role="status">Thanks. Your answer helps us pick better spots.</p>
      ) : (
        <>
          <div className="pair-tight">
            <button className="button" disabled={state === "sending"} onClick={() => send(true)}>Yes</button>
            <button className="button" disabled={state === "sending"} onClick={() => send(false)}>No</button>
          </div>
          {state === "failed" && <p className="error" role="alert">That didn&rsquo;t send. Please try again.</p>}
        </>
      )}
    </section>
  );
}
