import { generate } from "@/lib/ai/gemini";
import { context } from "@/lib/ai/contracts";
import { respond } from "@/lib/ai/respond";
export async function POST(request: Request) {
  return respond(request, context, generate);
}
