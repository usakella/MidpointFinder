import { handle, limitVisitor, readBody } from "@/lib/api";
import { EventError, makeIdeas, viewEvent } from "@/lib/events";
import { ideaKeys } from "@/lib/server-config";

/** Two Claude calls and a Google search can take a while. */
export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member, tally }) => {
    const keys = ideaKeys();
    if (!keys) throw new EventError(503, "Ideas aren't switched on yet. You can search Google Maps below.");
    await limitVisitor(db, request, "ideas");
    if (await makeIdeas(db, code, member, await readBody(request), keys)) await tally("ideas found");
    return viewEvent(db, code, member, Date.now(), true);
  });
}
