import { handle, limitVisitor, readBody } from "@/lib/api";
import { claimPerson, viewEvent } from "@/lib/events";
import { ideaKeys } from "@/lib/server-config";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member }) => {
    await limitVisitor(db, request, "join");
    const claimed = await claimPerson(db, code, member, (await readBody(request)).id);
    return { member: claimed, event: await viewEvent(db, code, claimed, Date.now(), ideaKeys() !== null) };
  });
}
