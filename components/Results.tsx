"use client";

import { MODE_LABELS, formatMiles, formatMinutes } from "@/lib/format";
import { getNeighborhood } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { ACTIVITIES, getPlaces } from "@/lib/places";
import { chooseActivity, reopenSampleGroup, type MeetupEvent, type Result, type View } from "@/lib/store";

export function Results({ event, result, view }: { event: MeetupEvent; result: Result; view: View }) {
  const spot = getNeighborhood(result.spot).name;
  const isOrganizer = view === "organizer";
  const longest = Math.max(...result.trips.map((t) => t.minutes));
  const chosen = ACTIVITIES.find((a) => a.id === event.activity);

  return (
    <div className="stack">
      <section className="sign">
        <p>Your midpoint is</p>
        <h1>{spot}</h1>
        <p>{formatMeetingTime(event.meetAt)}</p>
      </section>
      <p className="lead">{result.reason}</p>

      <section className="stack-small" aria-labelledby="trips">
        <h2 id="trips">Everyone&rsquo;s trip</h2>
        <ul className="trips">
          {result.trips.map((t) => (
            <li key={t.personId}>
              <div>
                <strong>{t.name}</strong>
                <span>{MODE_LABELS[t.mode]}</span>
              </div>
              <div className={`line ${t.mode}`} style={{ width: `${(t.minutes / longest) * 100}%` }} aria-hidden="true" />
              <p>{formatMinutes(t.minutes)}, {formatMiles(t.miles)}</p>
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
              className="button"
              aria-pressed={event.activity === a.id}
              disabled={!isOrganizer}
              onClick={() => chooseActivity(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>
        {!isOrganizer && (
          <p className="hint">
            {chosen ? `${event.organizer} chose “${chosen.label}”.` : `${event.organizer} is choosing for the group.`}
          </p>
        )}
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

      {isOrganizer && (
        <section className="testing stack-small">
          <h2>Try a different group</h2>
          <p className="hint">Testing tool. Real events will lock once the midpoint is shown.
            {result.source === "google" && " Each new calculation uses some of this month's limit."}</p>
          <button className="button" onClick={reopenSampleGroup}>Change sample group</button>
        </section>
      )}
    </div>
  );
}
