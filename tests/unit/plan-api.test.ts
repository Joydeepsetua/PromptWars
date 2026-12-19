// @vitest-environment node
import { it, expect, vi } from "vitest";
import { POST } from "@/app/api/ai/plan/route";
const request = {
  consent: true,
  team: false,
  topic: "blockers",
  observedMonths: 8,
  evidenceCount: 4,
  context: [],
};
const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));
const send = (body: unknown) =>
  POST(
    new Request("https://example.com/api/ai/plan", {
      method: "POST",
      headers: {
        origin: "https://example.com",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
it("rejects unapproved input and requires all monthly actions", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test");
  try {
    expect((await send({ ...request, rawText: "data" })).status).toBe(400);
    expect((await send({ ...request, consent: false })).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
    const goal = {
      priority: "Identify blockers",
      outcome: "Review every Friday",
      habit: "Weekly review",
      obstacle: "Missing details",
      milestones: Array.from(
        { length: 12 },
        (_, m) => "Review blockers in month " + (m + 1),
      ),
    };
    generateContent
      .mockResolvedValueOnce({
        text: JSON.stringify({ ...goal, milestones: [] }),
      })
      .mockResolvedValueOnce({ text: JSON.stringify(goal) });
    expect((await send(request)).status).toBe(502);
    expect(await (await send(request)).json()).toEqual(goal);
  } finally {
    vi.unstubAllEnvs();
  }
});
