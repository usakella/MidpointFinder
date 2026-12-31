import { handle, readBody } from "@/lib/api";
import { answerFairness, suggestBetter } from "@/lib/events";
import { isPublicSite } from "@/lib/server-config";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member, tally }) => {
    const { fair, better } = await readBody(request);
    if (better !== undefined) {
      await suggestBetter(db, code, member, better);
    } else if (await answerFairness(db, code, member, fair === true, isPublicSite())) {
      await tally(fair === true ? "felt fair" : "felt unfair");
    }
    return {};
  });
}
