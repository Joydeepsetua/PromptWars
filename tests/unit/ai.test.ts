// @vitest-environment node
import { it, expect, vi } from "vitest";
import { POST } from "@/app/api/ai/analyse/route";
import { grounded } from "@/lib/ai/contracts";
import { generate } from "@/lib/ai/gemini";
const origin = "https://yearly.example";
const input = {
  consent: true as const,
  observations: [
    { month: 2, records: 6, projectUpdates: 3, completed: 2 },
    { month: 5, records: 3, projectUpdates: 2, completed: 2 },
  ],
};
function post(body: unknown, from = origin) {
  return POST(
    new Request(origin + "/api/ai/analyse", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: from },
      body: JSON.stringify(body),
    }),
  );
}
it("rejects private fields, invalid consent, cross-origin and oversized inputs", async () => {
  expect((await post({ ...input, notes: "private" })).status).toBe(400);
  expect((await post({ ...input, consent: false })).status).toBe(400);
  expect((await post(input, "https://other.example")).status).toBe(403);
  expect((await post("a".repeat(5000))).status).toBe(413);
});
it("keeps the endpoint unavailable without credentials", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  try {
    expect((await post(input)).status).toBe(503);
  } finally {
    vi.unstubAllEnvs();
  }
});
it("accepts only observed references and rejects numerical claims", async () => {
  const answer = {
    months: [2, 5],
    hypothesis: "The logging mix may have shifted.",
    question: "Did the way you logged work change?",
    limitation: "Coverage varies by month.",
  };
  expect(() => grounded(input, { ...answer, months: [1] })).toThrow();
  expect(() =>
    grounded(input, { ...answer, hypothesis: "You completed 900 tasks." }),
  ).toThrow();
  const generateContent = vi
    .fn()
    .mockResolvedValue({ text: JSON.stringify(answer) });
  expect(await generate({ models: { generateContent } }, input)).toEqual(
    answer,
  );
  expect(JSON.parse(generateContent.mock.calls[0][0].contents)).toEqual(
    input.observations,
  );
});
