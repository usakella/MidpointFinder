import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trial } from "./Trial";

export const metadata: Metadata = { title: "Checks with Google Maps" };
export const dynamic = "force-dynamic";

/** For the team only. Test versions are behind Vercel's login; the public site hides this page. */
export default function TrialPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <>
      <header className="nav">
        <Link className="wordmark" href="/">Midpoint Finder</Link>
      </header>
      <main className="stack">
        <Trial />
      </main>
    </>
  );
}
