"use client";

import { useEffect, useRef } from "react";
import { goHome, goToCreate, useAppState } from "@/lib/store";
import { useStatus } from "@/lib/use-status";
import { CreateForm } from "./CreateForm";
import { Lines } from "./Lines";
import { Lobby } from "./Lobby";
import { Results } from "./Results";

export function App() {
  const state = useAppState();
  const mainRef = useRef<HTMLElement>(null);
  const event = state?.event ?? null;
  const step = !state ? "loading" : state.screen === "event" && event?.result ? "result" : state.screen;
  const lastStep = useRef(step);
  const status = useStatus(step);
  const live = status?.live ?? false;

  // Each step replaces the last, so start at the top and tell screen readers.
  useEffect(() => {
    if (lastStep.current !== "loading" && lastStep.current !== step) {
      window.scrollTo(0, 0);
      mainRef.current?.focus({ preventScroll: true });
    }
    lastStep.current = step;
  }, [step]);

  function startOver() {
    if (event && !window.confirm("Find a new midpoint? This event will be cleared.")) return;
    goToCreate();
  }

  return (
    <>
      <header className="nav">
        {event ? (
          <span className="wordmark">Midpoint Finder</span>
        ) : (
          <button className="wordmark" onClick={goHome}>Midpoint Finder</button>
        )}
        <button className="nav-action" onClick={startOver}>Find new midpoint</button>
      </header>
      <p className="sample-note">
        {live
          ? "Travel times are pulled from Google Maps"
          : "Sample version: travel times, distances and places are made up."}
      </p>
      <main ref={mainRef} tabIndex={-1} className={step === "home" ? "home" : undefined}>
        {step === "home" && <Home />}
        {step === "create" && <CreateForm peopleLeft={status?.peopleLeft ?? null} />}
        {step === "event" && event && <Lobby event={event} live={live} />}
        {step === "result" && event?.result && <Results event={event} result={event.result} />}
      </main>
    </>
  );
}

function Home() {
  return (
    <div>
      <h1>Meet somewhere that&rsquo;s fair for everyone</h1>
      <p className="lead">
        Tell us where your friends are coming from in New York City. We&rsquo;ll find the
        neighborhood where nobody gets stuck with the long trip.
      </p>
      <button className="button primary" onClick={goToCreate}>Find a midpoint</button>
      <Lines count={5} />
    </div>
  );
}
