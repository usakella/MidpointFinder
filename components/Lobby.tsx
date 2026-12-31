"use client";

import { useState } from "react";
import { findMidpoint, removePerson } from "@/lib/client";
import type { EventView, Member, PersonView, Times } from "@/lib/event-types";
import { MODE_LABELS } from "@/lib/format";
import { getNeighborhood } from "@/lib/neighborhoods";
import { formatMeetingTime } from "@/lib/new-york-time";
import { Badge } from "./Lines";
import { AddSomeoneForm, TripForm } from "./TripForm";

function startLabel(p: PersonView): string {
  const name = getNeighborhood(p.neighborhood).name;
  return p.start === "phone" ? `Near ${name}` : name;
}

export function Lobby({ event, live, onChange, onTimes }: {
  event: EventView;
  live: boolean;
  onChange: (event: EventView, member?: Member | null) => void;
  onTimes: (times: Times | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A name the organizer typed for someone else but hasn't added yet. */
  const [draft, setDraft] = useState("");

  const { you, people, size, organizer } = event;
  const joined = people.length;
  const full = joined >= size;
  const me = people.find((p) => p.id === you?.id);
  const expired = people.filter((p) => p.start === "expired");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const find = () =>
    run(async () => {
      setConfirming(false);
      const { event: next, times } = await findMidpoint(event.code);
      onTimes(times);
      onChange(next);
    });

  const remove = (id: string) => run(async () => onChange((await removePerson(event.code, id)).event));

  return (
    <div className="stack">
      <div className="stack-small">
        <h1>{you?.organizer ? "Gather your group" : `${organizer} wants to meet up`}</h1>
        <p>Meeting {formatMeetingTime(event.meetAt)}</p>
      </div>

      {you?.organizer && <ShareLink code={event.code} />}

      <section className="stack-small" aria-labelledby="joined">
        <h2 id="joined" aria-live="polite">{joined} of {size} joined</h2>
        {joined === 0 && <p className="hint">Nobody has added a trip yet.</p>}
        <ul className="people">
          {people.map((p, i) => (
            <li key={p.id}>
              <Badge name={p.name} index={i} />
              <span>
                <strong>{p.name}{p.id === you?.id ? " (you)" : ""}</strong>
                <small>{startLabel(p)}, {MODE_LABELS[p.mode].toLowerCase()}</small>
              </span>
              {p.id === you?.id ? (
                <button className="text-button" onClick={() => setEditing(true)} disabled={busy}>Change</button>
              ) : (
                you?.organizer && (
                  <button className="text-button" onClick={() => remove(p.id)} disabled={busy} aria-label={`Remove ${p.name}`}>
                    Remove
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
        {expired.length > 0 && (
          <p className="notice">
            {expired.length === joined ? "Everyone's" : `${expired.map((p) => (p.id === you?.id ? "Your" : `${p.name}'s`)).join(" and ")}`} shared
            location has been deleted because it got old. We&rsquo;ll use the middle of the neighborhood
            instead.{me?.start === "expired" && " Tap Change to share yours again."}
          </p>
        )}
      </section>

      {(!me || editing) &&
        (me || !full ? (
          <TripForm
            key={me ? "change" : "add"}
            code={event.code}
            name={you?.organizer ? organizer : undefined}
            trip={me}
            live={live}
            onJoined={(next, member) => {
              setEditing(false);
              onChange(next, member);
            }}
            onCancel={me ? () => setEditing(false) : undefined}
          />
        ) : (
          <p className="notice">
            {you?.organizer ? "Your group is full. Remove someone to add your own trip." : `This group is full. Ask ${organizer} to make room if you should be in it.`}
          </p>
        ))}

      {you?.organizer && !full && (
        <AddSomeoneForm code={event.code} onDraft={setDraft} onJoined={(next) => onChange(next)} />
      )}

      {you && (
        <div className="stack-small">
          {error && <p className="error" role="alert">{error}</p>}
          {confirming && you.canFind ? (
            <div className="card stack-small" role="group" aria-labelledby="confirm">
              <h2 id="confirm">Is everyone&rsquo;s info right?</h2>
              <p>
                {full ? `This counts all ${joined} people.` : `This counts ${joined} of ${size} people. Anyone who hasn't joined is left out.`}{" "}
                {draft && `${draft} isn't added yet. `}
                Nobody can change their trip after this.
              </p>
              <button className="button primary" onClick={find}>Yes, find the midpoint</button>
              <button className="button" onClick={() => setConfirming(false)}>Not yet</button>
            </div>
          ) : (
            <button className="button primary" disabled={!you.canFind || busy} onClick={() => setConfirming(true)}>
              {busy ? "One moment…" : "Find the midpoint"}
            </button>
          )}
          {!you.canFind && (
            <p className="hint">
              {you.organizer
                ? me
                  ? "You need at least two people to compare trips."
                  : `${organizer}, add your own trip first so you're counted.`
                : `Once everyone has joined, anyone can find the midpoint. ${organizer} can do it sooner.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ShareLink({ code }: { code: string }) {
  const [status, setStatus] = useState("");
  const link = `${window.location.origin}/e/${code}`;
  const canShare = typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Link copied. ");
    } catch {
      setStatus("Couldn't copy. Press and hold the link to copy it. ");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: "Help find a fair place to meet", url: link });
    } catch {
      // They closed the share menu.
    }
  }

  return (
    <section className="stack-small" aria-label="Share link">
      <div className="share">
        <code>{link}</code>
        <button className="button" onClick={copy}>Copy</button>
      </div>
      {canShare && <button className="button" onClick={share}>Send to your friends</button>}
      <p className="hint" role="status">
        {status}Anyone with this link can join and see names and neighborhoods. Keep using this
        browser, because it&rsquo;s how we know you&rsquo;re the organizer.
      </p>
    </section>
  );
}
