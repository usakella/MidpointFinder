"use client";

import { useState } from "react";
import type { Metric } from "@/lib/fairness";
import { createEvent } from "@/lib/store";

export function CreateForm() {
  const [name, setName] = useState("");
  const [size, setSize] = useState(4);
  const [metric, setMetric] = useState<Metric>("time");

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) createEvent(name.trim(), size, metric);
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
      <fieldset>
        <legend>How should we compare trips?</legend>
        <label className="choice">
          <input type="radio" name="metric" checked={metric === "time"} onChange={() => setMetric("time")} />
          <span>
            <strong>Travel time and distance</strong>
            <small>Balances minutes first, then uses miles to break ties.</small>
          </span>
        </label>
        <label className="choice">
          <input type="radio" name="metric" checked={metric === "distance"} onChange={() => setMetric("distance")} />
          <span>
            <strong>Distance only</strong>
            <small>Balances miles, however long they take.</small>
          </span>
        </label>
      </fieldset>
      <button className="button primary" disabled={!name.trim()}>Create event</button>
    </form>
  );
}
