import { useCallback, useEffect, useRef, useState } from "react";
import { RequestError, getEvent } from "./client.ts";
import type { EventView } from "./event-types.ts";

const SECOND = 1000;

/** Check often at first, then slow down for pages left open. */
function waitTime(openFor: number): number {
  if (openFor < 3 * 60 * SECOND) return 5 * SECOND;
  if (openFor < 15 * 60 * SECOND) return 15 * SECOND;
  return 60 * SECOND;
}

/** With ideas on, the list and votes keep changing after the midpoint is found. */
const isFinished = (event: EventView) => event.result !== null && event.ideas === null;

/** Keeps an event up to date. Stops when the page is hidden and once nothing more can change. */
export function useEvent(code: string) {
  const [event, setEvent] = useState<EventView | null>(null);
  const [problem, setProblem] = useState<{ gone: boolean; message: string } | null>(null);
  const finished = useRef(false);
  /** Goes up with every change made on this phone, so a slower, older answer can't undo it. */
  const version = useRef(0);

  const update = useCallback((next: EventView) => {
    version.current++;
    finished.current = isFinished(next);
    setEvent(next);
    setProblem(null);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let checking = false;
    let since = Date.now();

    async function check() {
      clearTimeout(timer);
      if (stopped || checking || finished.current || document.hidden) return;
      checking = true;
      const asked = version.current;
      try {
        const next = await getEvent(code);
        if (!stopped && asked === version.current) {
          finished.current = isFinished(next);
          setEvent(next);
          setProblem(null);
        }
      } catch (error) {
        const gone = error instanceof RequestError && error.status === 404;
        if (gone) finished.current = true;
        if (!stopped) setProblem({ gone, message: error instanceof Error ? error.message : "Something went wrong." });
      }
      checking = false;
      if (!stopped) timer = setTimeout(check, waitTime(Date.now() - since));
    }

    function returned() {
      if (document.hidden) return;
      since = Date.now();
      void check();
    }

    void check();
    document.addEventListener("visibilitychange", returned);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", returned);
    };
  }, [code]);

  return { event, problem, update };
}
