"use client";

import { useState } from "react";

/** Shown to everyone, before and after the midpoint is found. */
export function ShareLink({ code, hint }: { code: string; hint: string }) {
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
        {status}{hint}
      </p>
    </section>
  );
}
