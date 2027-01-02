"use client";

import { useState } from "react";
import { sendFeedback } from "@/lib/client";
import type { EventView, Member, Times } from "@/lib/event-types";
import { MODE_LABELS, formatMiles, formatMinutes } from "@/lib/format";
import { getNeighborhood } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { SEARCHES, routeLink, searchLink } from "@/lib/places";
import { Claim } from "./Claim";
import { Ideas } from "./Ideas";
import { Badge, Lines } from "./Lines";
import { ShareLink } from "./ShareLink";

export function Results({ event, result, times, noTimes, live, onChange }: {
  event: EventView;
  result: NonNullable<EventView["result"]>;
  /** Null until they arrive, and for people who aren't in the group. */
  times: Times | null;
  /** Why there are no times to show. */
  noTimes: string | null;
  live: boolean;
  onChange: (event: EventView, member?: Member | null) => void;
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
      <Claim event={event} onChange={onChange} />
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
        <p className="hint" role="status">
          {times ? (
            <>
              We don&rsquo;t save these times.{" "}
              {live ? <>They&rsquo;re from <span translate="no">Google Maps</span>, rounded to 5 minutes and half a mile.</> : "They're made-up sample times."}
              {people.some((p) => p.start !== "picked") &&
                " Times can differ a little between phones, because shared locations are deleted once the midpoint is found."}
            </>
          ) : me ? (
            noTimes ?? "Getting everyone’s travel times…"
          ) : (
            "Only people in this group can see travel times."
          )}
        </p>
      </section>

      <ShareLink
        code={event.code}
        hint={`Send this to your group${event.ideas ? " so everyone can see the plan and say what they’re up for" : " so everyone can see the plan"}. Anyone with it can see names and neighborhoods.`}
      />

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
