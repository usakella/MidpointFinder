"use client";

import { useState } from "react";
import { LIMIT_MESSAGE } from "@/lib/allowance";
import { defaultMeetingTime } from "@/lib/new-york-time";
import { createEvent } from "@/lib/store";
import { MeetingTime } from "./MeetingTime";

export function CreateForm({ peopleLeft }: { peopleLeft: number | null }) {
  const [name, setName] = useState("");
  const [size, setSize] = useState(4);
  const [meetAt, setMeetAt] = useState(() => defaultMeetingTime());
  const noneLeft = peopleLeft !== null && peopleLeft < 2;
  const tooMany = peopleLeft !== null && !noneLeft && peopleLeft < size;
  const ready = name.trim() !== "" && meetAt !== "" && !noneLeft && !tooMany;

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) createEvent(name.trim(), size, meetAt);
      }}
    >
      <h1>Set up your event</h1>
      <label className="field">
        Your name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={30}
          autoComplete="given-name"
        />
      </label>
      <label className="field">
        How many people, including you?
        <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
          {[2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>{n} people</option>
          ))}
        </select>
      </label>
      <MeetingTime value={meetAt} onChange={setMeetAt} />
      {noneLeft && <p className="error" role="alert">{LIMIT_MESSAGE}</p>}
      {tooMany && (
        <p className="error" role="alert">
          We only have room for {peopleLeft} more people this month. Choose a smaller group, or try
          again next month.
        </p>
      )}
      <button className="button primary" disabled={!ready}>Create event</button>
    </form>
  );
}
