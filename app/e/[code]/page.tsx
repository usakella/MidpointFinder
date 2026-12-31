import type { Metadata } from "next";
import { EventPage } from "@/components/EventPage";
import { Shell } from "@/components/Shell";
import { isLive } from "@/lib/server-config";

/** What the link looks like in a group chat. Says nothing about who's in the group. */
export const metadata: Metadata = {
  title: "Help find a fair place to meet | Midpoint Finder",
  description: "Add where you're coming from, and we'll find a spot that's fair for everyone.",
  robots: { index: false, follow: false },
};

export default async function SharedEventPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <Shell>
      <EventPage key={code} code={code} live={isLive()} />
    </Shell>
  );
}
