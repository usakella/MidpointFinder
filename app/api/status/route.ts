import { LOOKUPS_PER_PERSON, lookupsLeft } from "@/lib/allowance";
import { database, isLive } from "@/lib/server-config";

export const dynamic = "force-dynamic";

/** How many more people fit in this month's free limit. Null when we don't know or there's no limit. */
export async function GET() {
  try {
    const db = database();
    if (!isLive() || !db) return Response.json({ peopleLeft: null });
    return Response.json({ peopleLeft: Math.floor((await lookupsLeft(db)) / LOOKUPS_PER_PERSON) });
  } catch {
    // Let people carry on. Finding the midpoint makes its own check, and that's the one that counts.
    return Response.json({ peopleLeft: null });
  }
}
