import { expect, it } from "vitest";
import { analyse } from "@/features/analysis/engine";
import {
  activityAnswer,
  buildInput,
  chatRequest,
  checkReply,
} from "@/features/assistant/model";
import { lookup, spendingAnswer, spendingPrompt } from "@/features/assistant/search";
import { suggest, type Entry } from "@/features/ingestion/model";

const source = {
  id: "s",
  workspaceId: "w",
  demo: false,
  count: 1,
  createdAt: 1,
  settings: suggest(["Text"], "private"),
  digest: "x",
  name: "confidential.pdf",
};
function dataset(...inputs: Partial<Entry>[]) {
  const entries = inputs.map((fields, i): Entry => ({
    id: String(i),
    sourceId: "s",
    workspaceId: "w",
    date: null,
    kind: "Document",
    notes: "",
    project: "",
    title: "",
    location: "Page " + i,
    status: "",
    category: "",
    minutes: null,
    amountMinor: null,
    currency: "",
    fingerprint: "",
    ...fields,
  }));
  return analyse({ entries, sources: [source] }, false);
}
it("finds details inside an undated page without attaching the document", () => {
  const data = dataset(
    {
      title:
        "Opening text. ".repeat(90) + "Atlas launched on 17 June in Delhi.",
    },
    { title: "Confidential unrelated note" },
  );
  const q = "Where did Atlas launch?";
  const matches = lookup(data, q);
  expect(matches.excerpts).toHaveLength(1);
  expect(matches.excerpts[0]).toContain("17 June in Delhi");
  const base = buildInput(data, [], q, null);
  expect(JSON.stringify(base)).not.toContain("Delhi");
  const request = chatRequest.parse({
    ...base,
    matches: { summary: matches.summary, excerpts: matches.excerpts },
  });
  expect(JSON.stringify(request)).not.toMatch(
    /confidential|Confidential|Opening text. .{200}/,
  );
  const result = {
    answer: "Atlas launched in Delhi on 17 June.",
    months: [],
    references: [1],
    insufficient: false,
    change: "",
    limitation: "No year given.",
  };
  expect(checkReply(request, result)).toEqual(result);
  expect(() =>
    checkReply(request, { ...result, answer: "Atlas launched on 29 June." }),
  ).toThrow();
  expect(() => checkReply(request, { ...result, references: [2] })).toThrow();
  expect(() => checkReply(request, { ...result, references: [] })).toThrow();
});
it("computes totals over all matching rows, separates currencies and excludes other months", () => {
  const rows = Array.from({ length: 9 }, () => ({
    date: "2025-08-14",
    amountMinor: 1000,
    currency: "INR",
    category: "Travel",
  }));
  const data = dataset(
    ...rows,
    { ...rows[0], currency: "USD" },
    { ...rows[0], date: "2025-09-01" },
    { ...rows[0], category: "Food" },
  );
  const matches = lookup(data, "How much did I spend on travel in August?");
  expect(matches.excerpts).toHaveLength(6);
  expect(matches.summary).toMatch(
    /10 matching records.*INR\s*90.00.*USD\s*10.00/,
  );
});
it("ranks projects by logged minutes and finds only the named project", () => {
  const data = dataset(
    { project: "Atlas", minutes: 90 },
    { project: "Atlas", minutes: 30 },
    { project: "Boreal", minutes: 40 },
  );
  expect(lookup(data, "Which project consumed most time?").summary).toContain(
    "Atlas · 120 min",
  );
  expect(lookup(data, "How much time did I spend on Atlas?").rows).toHaveLength(
    2,
  );
  expect(lookup(data, "What about that?", ["2"]).rows[0].project).toBe(
    "Boreal",
  );
  expect(lookup(data, "Where is Zurich?").rows).toHaveLength(0);
});
it("finds project updates for the suggested monthly activity question", () => {
  const data = dataset({ kind: "Project", project: "Atlas", date: "2025-03-01" });
  expect(lookup(data, "Which months had the most activity?").rows).toHaveLength(1);
});

it("counts all dated records, includes ties and ignores undated records", () => {
  const data = dataset({ date: "2025-02-10" }, { date: "2025-07-12" }, {});
  const input = buildInput(data, [], "Which months had the most activity?", null);
  expect(activityAnswer(input)?.months).toEqual([2, 7]);
  expect(activityAnswer({ ...input, observations: [] })?.insufficient).toBe(true);
  expect(activityAnswer({ ...input, question: "Which months had the most activity for Atlas?" })).toBeNull();
});

it("calculates signed totals per currency and excludes local answers from AI history", () => {
  const data = dataset(
    { amountMinor: 350000, currency: "INR" },
    { amountMinor: -10000, currency: "INR" },
    { amountMinor: 250, currency: "USD" },
    {},
  );
  const local = spendingAnswer(data, spendingPrompt)!;
  expect(local.result.answer).toMatch(/3 records.*INR\s*3,400.00.*USD\s*2.50/);
  expect(local.recordIds).toEqual(["0", "1", "2"]);
  expect(spendingAnswer(data, "How much did I spend on food?")).toBeNull();
  const next = buildInput(data, [{
    ...local, id: "t", workspaceId: "w", sourceIds: ["s"], demo: false,
    createdAt: 0, original: null, decision: null, calculatedLocally: true,
    question: spendingPrompt,
  }], "What patterns stand out?", null);
  expect(next.history).toEqual([]);
});

it("keeps search results separate when a new snapshot reuses row IDs", () => {
  const oldData = dataset({ title: "Atlas" });
  const newData = dataset({ title: "Boreal" });
  expect(lookup(oldData, "Atlas").rows).toHaveLength(1);
  expect(lookup(newData, "Atlas").rows).toHaveLength(0);
  expect(lookup(newData, "Boreal").rows).toHaveLength(1);
});
it("totals exact categories, descriptions and months without fuzzy matches", () => {
  const data = dataset(
    { category: "Food", title: "Lunch", date: "2026-01-10", amountMinor: 1200, currency: "INR" },
    { category: "Food", title: "Dinner", date: "2026-02-10", amountMinor: 2300, currency: "INR" },
    { category: "Travel", title: "Food during trip", date: "2026-01-14", amountMinor: 4000, currency: "INR" },
  );
  expect(spendingAnswer(data, "How much did I spend on food?")?.result.answer).toMatch(/INR\s*35.00/);
  expect(spendingAnswer(data, "How much did I spend on food in January?")?.recordIds).toEqual(["0"]);
  expect(spendingAnswer(data, "How much did I pay for Dinner?")?.recordIds).toEqual(["1"]);
  expect(spendingAnswer(data, "How much did I spend in Jan?")?.recordIds).toEqual(["0", "2"]);
});
