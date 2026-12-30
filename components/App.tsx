"use client";

import { useEffect, useRef } from "react";
import { goHome, goToCreate, setView, useAppState, type View } from "@/lib/store";
import { useStatus } from "@/lib/use-status";
import { CreateForm } from "./CreateForm";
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
    if (event && !window.confirm("Start a new event? This one will be cleared.")) return;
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
        <button className="nav-action" onClick={startOver}>New event</button>
      </header>
      <p className="sample-note">
        {live
          ? "Early version: the places are made up. Travel times are from Google Maps."
          : "Sample version: travel times, distances and places are made up."}
      </p>
      {event && state && <ViewSwitch view={state.view} />}
      <main ref={mainRef} tabIndex={-1}>
        {step === "home" && <Home />}
        {step === "create" && <CreateForm peopleLeft={status?.peopleLeft ?? null} />}
        {step === "event" && event && state && <Lobby event={event} view={state.view} live={live} />}
        {step === "result" && event?.result && state && (
          <Results event={event} result={event.result} view={state.view} />
        )}
      </main>
    </>
  );
}

function Home() {
  return (
    <div className="home">
      <h1>Meet somewhere that&rsquo;s fair for everyone</h1>
      <p className="lead">
        Tell us where your friends are coming from in New York City. We&rsquo;ll find the
        neighborhood where nobody gets stuck with the long trip.
      </p>
      <button className="button primary" onClick={goToCreate}>Find a midpoint</button>
    </div>
  );
}

function ViewSwitch({ view }: { view: View }) {
  const options: { id: View; label: string }[] = [
    { id: "organizer", label: "Organizer" },
    { id: "friend", label: "Friend" },
  ];
  return (
    <div className="view-switch" role="group" aria-label="Whose screen to show">
      <span>Viewing as</span>
      {options.map((o) => (
        <button key={o.id} aria-pressed={view === o.id} onClick={() => setView(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
