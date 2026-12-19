// @vitest-environment node
import { it, expect, vi } from "vitest";
import { POST } from "@/app/api/ai/chat/route";
import { buildInput, checkReply, type Turn } from "@/features/assistant/model";
import { analyse } from "@/features/analysis/engine";
import { normalize, suggest } from "@/features/ingestion/model";
import { jsonGrid } from "@/features/ingestion/parse";
import { sampleProjects } from "@/features/ingestion/sample";

const grid = jsonGrid(JSON.stringify(sampleProjects(2025)));
const settings = suggest(grid.headers, "projects.json");
const entries = normalize(grid, settings, 2025).records.map((row, i) => ({
  ...row,
  id: String(i),
  workspaceId: "local",
  sourceId: "a",
  fingerprint: String(i),
}));
const a = analyse(
  {
    entries,
    sources: [
      {
        id: "a",
        workspaceId: "local",
        name: "private.json",
        demo: false,
        count: entries.length,
        digest: "x",
        createdAt: 1,
        settings,
      },
    ],
  },
  false,
);
const challenge = { text: "Logging volume was lower.", months: [8] };
const input = buildInput(
  a,
  [],
  "I shipped my biggest project then.",
  challenge,
);
const result = {
  answer: "Your account suggests a meaningful delivery.",
  months: [8],
  limitation: "Importance is self-reported.",
  change: "Fewer updates can coincide with important work.",
  insufficient: false,
};
const turn: Turn = {
  id: "turn",
  workspaceId: "local",
  sourceIds: ["a"],
  demo: false,
  createdAt: 0,
  question: input.question,
  original: challenge,
  result,
  decision: "pending",
};
it("sends accepted user context separately and excludes rejected, pending and stale revisions", () => {
  const next = buildInput(
    a,
    [
      turn,
      { ...turn, decision: "rejected" },
      { ...turn, decision: "accepted", sourceIds: ["removed"] },
      { ...turn, decision: "accepted" },
    ],
    "Why?",
    null,
  );
  expect(next.history).toEqual([]);
  expect(next.accepted).toEqual([
    { userContext: input.question, interpretation: result.answer, months: [8] },
  ]);
  expect(JSON.stringify(next)).not.toMatch(/Garden|private.json|Operations/);
  expect(next.observations.find((o) => o.month === 8)).toMatchObject({
    completed: 2,
    records: 2,
    minutes: 600,
  });
});
it("retains cited months on follow-up questions", () => {
  const next = buildInput(
    a,
    [{ ...turn, original: null, decision: null }],
    "And before that?",
    null,
  );
  expect(next.history[0].months).toEqual([8]);
});
it("requires a change explanation and original evidence for revisions", () => {
  expect(checkReply(input, result)).toEqual(result);
  expect(() => checkReply(input, { ...result, change: "" })).toThrow();
  expect(() => checkReply(input, { ...result, months: [7] })).toThrow();
  expect(() => checkReply(input, { ...result, months: [8, 9] })).toThrow();
});
const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));
it("validates requests and provider results at the chat route", async () => {
  vi.stubEnv("GEMINI_API_KEY", "mock");
  const send = (body: unknown) =>
    POST(
      new Request("https://example.org/api/ai/chat", {
        method: "POST",
        headers: {
          origin: "https://example.org",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
  try {
    expect((await send({ ...input, consent: false })).status).toBe(400);
    expect((await send({ ...input, files: [] })).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
    generateContent
      .mockResolvedValueOnce({ text: JSON.stringify(result) })
      .mockResolvedValueOnce({ text: "{}" });
    expect(await (await send(input)).json()).toEqual(result);
    const invalid = await send(input);
    expect(invalid.status).toBe(502);
    expect(await invalid.json()).toEqual({ error: "unverified", reason: "format" });
    for (const [reason, fields] of Object.entries({
      number: { answer: "You logged 99999 minutes." },
      citation: { references: [4] },
      revision: { change: "" },
    })) {
      generateContent.mockResolvedValueOnce({ text: JSON.stringify({ ...result, ...fields }) });
      expect(await (await send(input)).json()).toEqual({ error: "unverified", reason });
    }
    generateContent.mockRejectedValueOnce({ status: 429 });
    expect((await send(input)).status).toBe(429);
    generateContent.mockRejectedValueOnce(new Error("private details"));
    const unavailable = await send(input);
    expect(unavailable.status).toBe(502);
    expect(await unavailable.json()).toEqual({ error: "Analysis unavailable" });
  } finally {
    vi.unstubAllEnvs();
  }
});
