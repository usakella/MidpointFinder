import { handle } from "@/lib/api";
import { viewEvent } from "@/lib/events";
import { ideaKeys } from "@/lib/server-config";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, ({ db, member }) => viewEvent(db, code, member, Date.now(), ideaKeys() !== null));
}
