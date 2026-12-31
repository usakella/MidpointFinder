import { handle, limitVisitor, readBody } from "@/lib/api";
import { createEvent } from "@/lib/events";

export async function POST(request: Request) {
  return handle(request, async ({ db, tally }) => {
    const body = await readBody(request);
    await limitVisitor(db, request, "create");
    const created = await createEvent(db, body);
    await tally("links created");
    return created;
  });
}
