import Link from "next/link";
import { Lines } from "@/components/Lines";
import { Shell } from "@/components/Shell";

/** Checked on every visit, so the banner always matches the current settings. */
export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <Shell home>
      <div>
        <h1>Meet somewhere that&rsquo;s fair for everyone</h1>
        <p className="lead">
          Tell us where your friends are coming from in New York City. We&rsquo;ll find the
          neighborhood where nobody gets stuck with the long trip.
        </p>
        <Link className="button primary" href="/new">Find a midpoint</Link>
        <Lines count={5} />
      </div>
    </Shell>
  );
}
