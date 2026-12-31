import type { Metadata } from "next";
import { CreateForm } from "@/components/CreateForm";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = { title: "Set up your event | Midpoint Finder" };

/** Checked on every visit, so the banner always matches the current settings. */
export const dynamic = "force-dynamic";

export default function NewEventPage() {
  return (
    <Shell>
      <CreateForm />
    </Shell>
  );
}
