"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LIMIT_MESSAGE } from "@/lib/allowance";
import { createEvent, getStatus, saveMember } from "@/lib/client";
import { defaultMeetingTime } from "@/lib/new-york-time";
import { MeetingTime } from "./MeetingTime";

const never = () => () => {};

export function CreateForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [size, setSize] = useState(4);
  // The suggested time depends on the clock, so fill it in on the phone, not when the page is built.
  const suggested = useSyncExternalStore(never, () => defaultMeetingTime(), () => "");
  const [chosen, setChosen] = useState<string | null>(null);
  const meetAt = chosen ?? suggested;
  const [peopleLeft, setPeopleLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getStatus().then((s) => setPeopleLeft(s.peopleLeft)).catch(() => {});
  }, []);

  const noneLeft = peopleLeft !== null && peopleLeft < 2;
  const tooMany = peopleLeft !== null && !noneLeft && peopleLeft < size;
  const ready = name.trim() !== "" && meetAt !== "" && !noneLeft && !tooMany && !busy;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const { code, member } = await createEvent({ name, size, meetAt });
      saveMember(code, member);
      router.push(`/e/${code}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void submit();
      }}
    >
      <h1>Set up your event</h1>
      <label className="field">
        Your name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="given-name" />
      </label>
      <label className="field">
        How many people, including you?
        <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
          {[2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>{n} people</option>
          ))}
        </select>
      </label>
      <MeetingTime value={meetAt} onChange={setChosen} />
      {noneLeft && <p className="error" role="alert">{LIMIT_MESSAGE}</p>}
      {tooMany && (
        <p className="error" role="alert">
          We only have room for {peopleLeft} more people this month. Choose a smaller group, or try
          again next month.
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={!ready}>{busy ? "Creating…" : "Create event"}</button>
    </form>
  );
}
