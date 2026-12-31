import Link from "next/link";
import { isLive } from "@/lib/server-config";

/** The bar at the top of every page. */
export function Shell({ home, children }: { home?: boolean; children: React.ReactNode }) {
  return (
    <>
      <header className="nav">
        <Link className="wordmark" href="/">Midpoint Finder</Link>
        <Link className="nav-action" href="/new">Find new midpoint</Link>
      </header>
      <p className="sample-note">
        {isLive() ? "Travel times are pulled from Google Maps" : "Sample version: travel times are made up"}
      </p>
      <main className={home ? "home" : undefined}>{children}</main>
    </>
  );
}
