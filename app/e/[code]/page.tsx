import Link from "next/link";

/** Where a share link lands until events are stored somewhere everyone can reach. */
export default function SharedEventPage() {
  return (
    <>
      <header className="nav">
        <Link className="wordmark" href="/">Midpoint Finder</Link>
      </header>
      <main>
        <h1>This link doesn&rsquo;t work yet</h1>
        <p className="lead">
          This is an early version, and events only exist in the browser that made them. You can
          start a sample event of your own instead.
        </p>
        <Link className="button primary" href="/">Go to the start page</Link>
      </main>
    </>
  );
}
