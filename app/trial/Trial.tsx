"use client";

import { useState } from "react";
import { MeetingTime } from "@/components/MeetingTime";
import { MODE_LABELS } from "@/lib/format";
import { lookupsNeeded } from "@/lib/calculate";
import { SPOTS_CHECKED } from "@/lib/midpoint";
import { MEETING_SPOTS, getNeighborhood } from "@/lib/neighborhoods";
import { defaultMeetingTime, fromNewYork } from "@/lib/new-york-time";
import { CLOSE_CHECKS, GROUP_CHECKS, ROUTE_CHECKS } from "@/lib/trial";
import { checkClose, checkRoutes, checkShortlist } from "./actions";

const name = (id: string) => getNeighborhood(id).name;

function Check<T>({ title, about, button, run, labels, show, meetAt }: {
  title: string;
  about: string;
  button: string;
  run: (meetAt: string) => Promise<{ ok: true; rows: T[] } | { ok: false; message: string }>;
  labels: string[];
  show: (row: T) => string;
  meetAt: string;
}) {
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<T[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setProblem(null);
    try {
      const answer = await run(fromNewYork(meetAt || defaultMeetingTime()).toISOString());
      if (answer.ok) setRows(answer.rows);
      else setProblem(answer.message);
    } catch {
      setProblem("The check couldn't run. Please try again.");
    }
    setBusy(false);
  }

  return (
    <section className="stack-small">
      <h2>{title}</h2>
      <p className="hint">{about}</p>
      <button className="button primary" onClick={start} disabled={busy}>{busy ? "Asking Google Maps…" : button}</button>
      <div role="status">{problem && <p className="error">{problem}</p>}</div>
      <ul className="people">
        {labels.map((label, i) => (
          <li key={label}>
            <span><strong>{label}</strong>{rows && <small>{show(rows[i])}</small>}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Trial() {
  const [meetAt, setMeetAt] = useState("");
  const closeLookups = CLOSE_CHECKS.reduce((sum, people) => sum + lookupsNeeded(people), 0);
  const groupLookups = GROUP_CHECKS.flat().length * MEETING_SPOTS.length;

  return (
    <>
      <div className="stack-small">
        <h1>Checks with Google Maps</h1>
        <p className="lead">For the team only. These checks use real lookups from the month&rsquo;s 4,950.</p>
      </div>
      <MeetingTime value={meetAt} onChange={setMeetAt} optional />
      <Check
        title="Which trains and buses does Google use?"
        about={`"Subway" shouldn't show any buses, and Jersey City trips should show PATH. Uses ${ROUTE_CHECKS.length} lookups.`}
        button="Check the routes"
        run={checkRoutes}
        meetAt={meetAt}
        labels={ROUTE_CHECKS.map((t) => `${name(t.from)} to ${name(t.to)}, ${MODE_LABELS[t.mode].toLowerCase()}`)}
        show={(r) => (r ? `${r.minutes} min: ${r.lines.join(", then ") || "walking only"}` : "No route")}
      />
      <Check
        title="Do friends who start close together meet nearby?"
        about={`Compares the app's picks with the answers saved in our evals. Uses about ${closeLookups + CLOSE_CHECKS.flat().length} lookups.`}
        button="Check close groups"
        run={checkClose}
        meetAt={meetAt}
        labels={CLOSE_CHECKS.map((g) => g.map((p) => name(p.from)).join(" + "))}
        show={(r) => `${r.spot}: ${r.trips.map((t) => `${t.minutes} min${t.onFoot ? " on foot" : ""}${t.withBus !== undefined ? ` (${t.withBus} with the bus)` : ""}`).join(" and ")}. ${r.reason}`}
      />
      <Check
        title="Does the shortlist miss a better spot?"
        about={`Compares checking ${SPOTS_CHECKED} spots with checking all ${MEETING_SPOTS.length}. Uses about ${groupLookups} lookups, so run it once.`}
        button="Check the shortlist"
        run={checkShortlist}
        meetAt={meetAt}
        labels={GROUP_CHECKS.map((g) => g.map((p) => `${name(p.from)} (${MODE_LABELS[p.mode].toLowerCase()})`).join(" + "))}
        show={(r) =>
          !r ? "No spot everyone can get to"
          : r.short === r.full ? `Same winner: ${r.full}`
          : `${SPOTS_CHECKED} spots picked ${r.short}. All spots picked ${r.full}. The longest trip is ${Math.abs(r.extraMinutes)} min ${r.extraMinutes < 0 ? "shorter" : "longer"} with ${SPOTS_CHECKED}.`
        }
      />
    </>
  );
}
