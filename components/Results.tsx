"use client";

import { MODE_LABELS, formatMiles, formatMinutes } from "@/lib/format";
import { getNeighborhood } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { ACTIVITIES, getPlaces } from "@/lib/places";
import { Badge, Lines } from "./Lines";
import { chooseActivity, reopenSampleGroup, type MeetupEvent, type Result } from "@/lib/store";

export function Results({ event, result }: { event: MeetupEvent; result: Result }) {
  const spot = getNeighborhood(result.spot).name;
  const counted = result.trips.length;
  const longest = Math.max(...result.trips.map((t) => t.minutes));
  const chosen = ACTIVITIES.find((a) => a.id === event.activity);

  return (
    <div className="stack">
      <section className="sign">
        <p>Your midpoint is</p>
        <h1>{spot}</h1>
        <p>{formatMeetingTime(event.meetAt)}</p>
        <Lines count={counted} />
      </section>
      <p className="lead">{result.reason}</p>

      <section className="stack-small" aria-labelledby="trips">
        <h2 id="trips">{counted < event.size ? `Trips for ${counted} of ${event.size} people` : "Everyone\u2019s trip"}</h2>
        {counted < event.size && (
          <p className="hint">Anyone who wasn&rsquo;t added isn&rsquo;t part of this midpoint.</p>
        )}
        <ul className="trips">
          {result.trips.map((t, i) => (
            <li key={t.personId}>
              <Badge name={t.name} index={i} />
              <div>
                <div className="trip-name">
                  <strong>{t.name}</strong>
                  <strong>{formatMinutes(t.minutes)}</strong>
                </div>
                <div className={`line person-${i}`} style={{ width: `${(t.minutes / longest) * 100}%` }} aria-hidden="true" />
                <p>{MODE_LABELS[t.mode]}, {formatMiles(t.miles)}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="hint">
          Longer lines mean longer trips. We compare travel time only.{" "}
          {result.source === "google" ? (
            <>Times and distances from <span translate="no">Google Maps</span>,</>
          ) : (
            "Based on sample data, which doesn't change with your meeting time,"
          )}{" "}
          rounded to 5 minutes and half a mile.
        </p>
      </section>

      <section className="stack-small" aria-labelledby="activity">
        <h2 id="activity">What are you looking to do in this area?</h2>
        <div className="activities">
          {ACTIVITIES.map((a) => (
            <button
              key={a.id}
              className={`button activity-${a.id}`}
              aria-pressed={event.activity === a.id}
              onClick={() => chooseActivity(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>
      </section>

      {chosen && (
        <section className="stack-small" aria-labelledby="places">
          <h2 id="places">Sample places near {spot}</h2>
          <p className="hint">
            These names are made up. Tapping one searches Google Maps for that kind of place in {spot}.
          </p>
          <ol className="places">
            {getPlaces(result.spot, chosen.id).map((p) => (
              <li key={p.name}>
                <a href={p.mapsUrl} target="_blank" rel="noopener noreferrer">
                  <span>
                    <strong>{p.name}</strong>
                    <small>{p.kind} (sample)</small>
                  </span>
                  <span className="distance">{p.miles} mi</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="testing stack-small">
        <h2>Try a different group</h2>
        <p className="hint">
          Testing tool. Real events will lock once the midpoint is shown.
          {result.source === "google" && " Each new calculation uses some of this month's limit."}
        </p>
        <button className="button" onClick={reopenSampleGroup}>Change sample group</button>
      </section>
    </div>
  );
}
