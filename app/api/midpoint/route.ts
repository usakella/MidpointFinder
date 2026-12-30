import { calculate, readQuestion } from "@/lib/calculate";
import { googleAccess, isLive } from "@/lib/server-config";

export const maxDuration = 30;

/** Starting points arrive in the request body, never in the address, so they stay out of links and logs. */
export async function POST(request: Request) {
  const question = readQuestion(await request.json().catch(() => null));
  if (!question) {
    return Response.json({ message: "Something about this group doesn't look right. Please start a new event." }, { status: 400 });
  }
  const answer = await calculate(question, isLive(), googleAccess());
  return answer.ok
    ? Response.json(answer.result)
    : Response.json({ message: answer.message }, { status: answer.status });
}
