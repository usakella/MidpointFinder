import { handle, readBody } from "@/lib/api";
import { removePerson, viewEvent } from "@/lib/events";
import { ideaKeys } from "@/lib/server-config";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member }) => {
    await removePerson(db, code, member, (await readBody(request)).id);
    return { event: await viewEvent(db, code, member, Date.now(), ideaKeys() !== null) };
  });
}
