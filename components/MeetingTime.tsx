"use client";

export function MeetingTime({ value, onChange, optional }: { value: string; onChange: (v: string) => void; optional?: boolean }) {
  return (
    <label className="field">
      {optional ? "Meeting time in New York (leave empty for the next 7 pm)" : "When are you meeting? (New York time)"}
      <input type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} required={!optional} />
    </label>
  );
}
