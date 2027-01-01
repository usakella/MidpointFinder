"use client";

import { useState } from "react";
import { getIdeas, sendVotes, sendWish } from "@/lib/client";
import { WANTS, type EventView, type IdeasView } from "@/lib/event-types";

/** What the group is up for, one shared list of places, and votes. */
export function Ideas({ event, ideas, me, onChange, fallback }: {
  event: EventView;
  ideas: IdeasView;
  /** This person's id, or null if they're only looking. */
  me: string | null;
  onChange: (event: EventView) => void;
  /** The plain Google Maps buttons, for when ideas don't work. */
  fallback: React.ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const people = event.people.filter((p) => event.result!.counted.includes(p.id));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? "Someone";
  const finding = asking || ideas.finding;

  async function run(action: () => Promise<EventView>) {
    setError(null);
    try {
      const next = await action();
      onChange(next);
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }

  async function ask(change?: string) {
    setAsking(true);
    const next = await run(() => getIdeas(event.code, change));
    setAsking(false);
    return next !== null;
  }

  async function answer(wish: { wants: string[]; note: string }) {
    const next = await run(() => sendWish(event.code, wish));
    // The last person to answer starts the search for everyone.
    if (next?.ideas && !next.ideas.latest && next.ideas.answers.length >= people.length) await ask();
    return next !== null;
  }

  return (
    <section className="stack-small" aria-labelledby="ideas">
      <h2 id="ideas">{ideas.latest ? (ideas.latest.suitsEveryone ? "One place for all of you" : "Ideas for your group") : "What are you up for?"}</h2>
      {ideas.latest ? (
        <List event={event} latest={ideas.latest} votes={ideas.votes} me={me} nameOf={nameOf} run={run} />
      ) : (
        <>
          {me && <WishForm key={me} saved={ideas.answers.find((a) => a.id === me)} disabled={finding} onSend={answer} />}
          <ul className="people">
            {people.map((p) => {
              const said = ideas.answers.find((a) => a.id === p.id);
              return (
                <li key={p.id}>
                  <span>
                    <strong>{p.name}{p.id === me ? " (you)" : ""}</strong>
                    <small>{said ? [said.wants.join(", "), said.note && `“${said.note}”`].filter(Boolean).join(": ") : "Hasn’t answered yet"}</small>
                  </span>
                </li>
              );
            })}
          </ul>
          {me && (
            <>
              <button
                className="button primary"
                disabled={finding || ideas.answers.length === 0}
                aria-describedby={ideas.answers.length === 0 ? "ideas-hint" : undefined}
                onClick={() => ask()}
              >
                {finding ? "Finding ideas…" : "Get ideas now"}
              </button>
              {ideas.answers.length === 0 && <p className="hint" id="ideas-hint">Send an answer first. The search starts by itself once everyone has answered.</p>}
            </>
          )}
        </>
      )}
      <div role="status">{finding && <p className="notice">Looking for places that suit your group. This can take up to a minute.</p>}</div>
      {error && <p className="error" role="alert">{error}</p>}
      {ideas.latest && me && (ideas.roundsLeft > 0
        ? <ChangeForm left={ideas.roundsLeft} disabled={finding} onSend={ask} />
        : <p className="hint">Your group has used all its lists.</p>)}
      {(error || ideas.latest?.options.length === 0) && fallback}
    </section>
  );
}

function WishForm({ saved, disabled, onSend }: {
  saved?: { wants: string[]; note: string };
  disabled: boolean;
  onSend: (wish: { wants: string[]; note: string }) => Promise<boolean>;
}) {
  const [wants, setWants] = useState<string[]>(saved?.wants ?? []);
  const [note, setNote] = useState(saved?.note ?? "");
  const [open, setOpen] = useState(!saved);
  const [busy, setBusy] = useState(false);

  if (!open) return <button className="text-button" disabled={disabled} onClick={() => setOpen(true)}>Change my answer</button>;
  return (
    <form
      className="card stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await onSend({ wants, note })) setOpen(false);
        setBusy(false);
      }}
    >
      <fieldset>
        <legend>Tap as many as you like</legend>
        <div className="modes">
          {WANTS.map((w) => (
            <label key={w} className="mode-option">
              <input
                type="checkbox"
                checked={wants.includes(w)}
                onChange={(e) => setWants(e.target.checked ? [...wants, w] : wants.filter((x) => x !== w))}
              />
              <span>{w}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        Describe important things to consider (optional)
        <small>
          For example: if you picked food, do you have any dietary restrictions? If so, list them out. Is there a specific
          vibe you prefer for the restaurant, budget limits, etc?
        </small>
        <textarea rows={4} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p className="hint">
        Your group sees this. We send it without your name to Claude, an AI, which uses it to search Google Maps. We delete it with the event. Claude&rsquo;s maker keeps it for 30 days.
      </p>
      <button className="button primary" disabled={busy || disabled || (wants.length === 0 && !note.trim())}>{busy ? "Sending…" : "Send"}</button>
    </form>
  );
}

function List({ event, latest, votes, me, nameOf, run }: {
  event: EventView;
  latest: NonNullable<IdeasView["latest"]>;
  votes: string[][];
  me: string | null;
  nameOf: (id: string) => string;
  run: (action: () => Promise<EventView>) => Promise<EventView | null>;
}) {
  const [busy, setBusy] = useState(false);
  const mine = votes.flatMap((ids, i) => (me && ids.includes(me) ? [i] : []));
  const most = Math.max(0, ...votes.map((v) => v.length));
  const leaders = votes.filter((v) => v.length === most).length;
  const order = latest.options.map((option, i) => ({ option, i, ids: votes[i] ?? [] })).sort((a, b) => b.ids.length - a.ids.length);

  async function toggle(i: number) {
    setBusy(true);
    await run(() => sendVotes(event.code, latest.round, mine.includes(i) ? mine.filter((x) => x !== i) : [...mine, i]));
    setBusy(false);
  }

  return (
    <>
      {latest.change && <p className="hint">{latest.change.by} asked: &ldquo;{latest.change.text}&rdquo;</p>}
      <p>{latest.intro}</p>
      <ul className="ideas">
        {order.map(({ option, i, ids }) => (
          <li key={option.url} className="card stack-small">
            <div>
              <h3>{option.name}</h3>
              <small>{option.kind}{order.length > 1 && most > 0 && leaders === 1 && ids.length === most ? ". Most votes" : ""}</small>
            </div>
            <p>{option.why}</p>
            <a href={option.url} target="_blank" rel="noopener noreferrer" aria-label={`${option.name} on Google Maps`}>
              <span translate="no" className="google-maps">Google Maps</span>
            </a>
            {me && (
              <button className="button" aria-pressed={mine.includes(i)} disabled={busy} onClick={() => toggle(i)} aria-label={`I'd be happy with ${option.name}`}>
                👍 {ids.length}
              </button>
            )}
            {ids.length > 0 && <p className="hint">{ids.map(nameOf).join(", ")}</p>}
          </li>
        ))}
      </ul>
      <p className="hint">Written by AI, which can be wrong. Check opening hours, and ask the place about allergies.</p>
    </>
  );
}

function ChangeForm({ left, disabled, onSend }: { left: number; disabled: boolean; onSend: (change: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  return (
    <form
      className="stack-small"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.trim() && (await onSend(text.trim()))) setText("");
      }}
    >
      <label className="field">
        Want something different?
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Somewhere cheaper" autoComplete="off" />
      </label>
      <button className="button" disabled={disabled || !text.trim()}>{disabled ? "Finding ideas…" : "Ask"}</button>
      <p className="hint">This replaces the list for everyone. {left} {left === 1 ? "list" : "lists"} left.</p>
    </form>
  );
}
