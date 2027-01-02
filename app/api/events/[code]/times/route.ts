import { handle, limitVisitor } from "@/lib/api";
import { lookUpTimes } from "@/lib/events";
import { googleKey, isLive } from "@/lib/server-config";

export const maxDuration = 30;

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member }) => {
    await limitVisitor(db, request, "times");
    return lookUpTimes(db, code, member, isLive() ? { apiKey: googleKey() } : null);
  });
}
