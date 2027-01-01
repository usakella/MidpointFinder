import { handle, readBody } from "@/lib/api";
import { saveVotes, viewEvent } from "@/lib/events";
import { ideaKeys } from "@/lib/server-config";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member }) => {
    await saveVotes(db, code, member, await readBody(request));
    return viewEvent(db, code, member, Date.now(), ideaKeys() !== null);
  });
}
