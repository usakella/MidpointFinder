import { handle, limitVisitor, readBody } from "@/lib/api";
import { joinEvent, viewEvent } from "@/lib/events";

/** Locations arrive in the request body, never in the address, so they stay out of links and logs. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member, tally }) => {
    const body = await readBody(request);
    await limitVisitor(db, request, "join");
    const joined = await joinEvent(db, code, member, body);
    if (joined.isNew) await tally("people joined");
    if (joined.sharedLocation) await tally("phone locations shared");
    return { member: joined.member, event: await viewEvent(db, code, joined.member ?? member) };
  });
}
