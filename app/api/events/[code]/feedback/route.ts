import { handle, readBody } from "@/lib/api";
import { answerFairness } from "@/lib/events";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return handle(request, async ({ db, member, tally }) => {
    const { fair } = await readBody(request);
    if (await answerFairness(db, code, member)) await tally(fair === true ? "felt fair" : "felt unfair");
    return {};
  });
}
