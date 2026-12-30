import { useEffect, useState } from "react";

export type Status = { live: boolean; peopleLeft: number | null };

/** Null until the server answers. */
export function useStatus(screen: string): Status | null {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    let current = true;
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Status | null) => {
        if (current && s) setStatus(s);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
    // Ask again on each new screen, because the allowance goes down as people use it.
  }, [screen]);
  return status;
}
