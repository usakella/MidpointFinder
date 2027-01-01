"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveMember } from "@/lib/client";
import type { EventView, Member, Times } from "@/lib/event-types";
import { useEvent } from "@/lib/use-event";
import { Lobby } from "./Lobby";
import { Results } from "./Results";

export function EventPage({ code, live }: { code: string; live: boolean }) {
  const { event, problem, update } = useEvent(code);
  const [times, setTimes] = useState<Times | null>(null);
  const done = Boolean(event?.result);
  const wasDone = useRef<boolean | null>(null);

  // When the group turns into a result, start at the top.
  useEffect(() => {
    if (!event) return;
    if (wasDone.current === false && done) window.scrollTo(0, 0);
    wasDone.current = done;
  }, [event, done]);

  function changed(next: EventView, member?: Member | null) {
    if (member) saveMember(code, member);
    update(next);
  }

  if (problem?.gone) {
    return (
      <div className="stack">
        <h1>This event isn&rsquo;t here</h1>
        <p className="lead">The link may be incomplete, or the event is over. Events are deleted a day after the meeting time.</p>
        <Link className="button primary" href="/new">Find a new midpoint</Link>
      </div>
    );
  }
  if (!event) {
    return problem ? <p className="error" role="alert">{problem.message}</p> : <p role="status">Opening the event…</p>;
  }
  return (
    <>
      {problem && <p className="error" role="alert">{problem.message}</p>}
      {event.result ? (
        <Results event={event} result={event.result} times={times} live={live} onChange={changed} />
      ) : (
        <Lobby event={event} live={live} onChange={changed} onTimes={setTimes} />
      )}
    </>
  );
}
