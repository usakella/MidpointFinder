import { handle, limitVisitor } from "@/lib/api";
import { findEventMidpoint, viewEvent } from "@/lib/events";
import { googleKey, ideaKeys, isLive } from "@/lib/server-config";

export const maxDuration = 30;

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member, tally }) => {
    await limitVisitor(db, request, "find");
    const { times, found } = await findEventMidpoint(db, code, member, isLive() ? { apiKey: googleKey() } : null);
    if (found) await tally("midpoints found");
    return { times, event: await viewEvent(db, code, member, Date.now(), ideaKeys() !== null) };
  });
}
