import { LOOKUPS_PER_PERSON, lookupsLeft } from "@/lib/allowance";
import { googleAccess, isLive } from "@/lib/server-config";

export const dynamic = "force-dynamic";

/** Tells the page whether times are real, and how many more people fit this month. */
export async function GET() {
  if (!isLive()) return Response.json({ live: false, peopleLeft: null });
  try {
    const google = googleAccess();
    const left = google ? await lookupsLeft(google.command) : 0;
    return Response.json({ live: true, peopleLeft: google ? Math.floor(left / LOOKUPS_PER_PERSON) : null });
  } catch {
    // Let people carry on. The calculation makes its own check and is the one that counts.
    return Response.json({ live: true, peopleLeft: null });
  }
}
