import { client, type Client } from "./gemini";
import type { ZodType } from "zod";
export class UnverifiedReply extends Error {
  constructor(readonly reason: "citation" | "revision" | "number" | "format") {
    super(reason);
  }
}

const headers = { "Cache-Control": "no-store" };
const reject = (status: number) =>
  Response.json({ error: "Analysis unavailable" }, { status, headers });
// Per-instance budget. Configure a distributed limit at the hosting edge too.
let reset = 0,
  remaining = 0;
export async function respond<T>(
  request: Request,
  schema: ZodType<T>,
  generate: (ai: Client, input: T) => Promise<unknown>,
  limit = 4096,
) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return reject(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reject(415);
  if (!request.body || Number(request.headers.get("content-length")) > limit)
    return reject(413);
  const reader = request.body.getReader();
  let size = 0,
    text = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return reject(413);
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    return reject(400);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return reject(400);
  }
  const input = schema.safeParse(payload);
  if (!input.success) return reject(400);
  if (!process.env.GEMINI_API_KEY) return reject(503);

  if (Date.now() >= reset) {
    reset = Date.now() + 60000;
    remaining = 10;
  }
  if (remaining <= 0) return reject(429);
  remaining--;
  try {
    return Response.json(
      await generate(client(process.env.GEMINI_API_KEY), input.data),
      { headers },
    );
  } catch (error) {
    if (error instanceof UnverifiedReply)
      return Response.json({ error: "unverified", reason: error.reason }, { status: 502, headers });
    if (error instanceof Error && error.name === "TimeoutError")
      return reject(504);
    if (error && typeof error === "object" && "status" in error) {
      if (error.status === 429) return reject(429);
      if ([401, 403, 404].includes(Number(error.status))) return reject(503);
    }
    return reject(502);
  }
}
