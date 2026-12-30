"use client";

import { useState } from "react";
import { createEvent } from "@/lib/store";

export function CreateForm() {
  const [name, setName] = useState("");
  const [size, setSize] = useState(4);

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) createEvent(name.trim(), size);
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
      <button className="button primary" disabled={!name.trim()}>Create event</button>
    </form>
  );
}
