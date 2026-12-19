import { expect, it } from "vitest";
import { analyse } from "@/features/analysis/engine";
import { suggest, type Entry, type Source } from "@/features/ingestion/model";

function source(id: string, demo = false): Source {
  return {
    id,
    name: id + ".csv",
    digest: id,
    settings: suggest(["Task"], id),
    workspaceId: "w",
    demo,
    count: 1,
    createdAt: 0,
  };
}
function row(
  id: string,
  date: string | null,
  extra: Partial<Entry> = {},
): Entry {
  return {
    id,
    date,
    sourceId: "p",
    workspaceId: "w",
    location: id,
    fingerprint: id,
    title: id,
    notes: "",
    kind: "Project",
    category: "",
    status: "",
    project: "",
    currency: "",
    amountMinor: null,
    minutes: null,
    ...extra,
  };
}
it("separates demo and undated rows, distinguishes zeros and gaps", () => {
  const data = {
    sources: [source("p"), source("s", true)],
    entries: [
      row("a", "2025-01-02", { status: "Done" }),
      row("b", "2025-03-02", { status: "Blocked" }),
      row("c", null),
      row("d", "2025-02-01", { sourceId: "s" }),
    ],
  };
  const a = analyse(data, false);
  expect(a.coverage).toBe(2);
  expect(a.series[1].points.slice(0, 3).map((p) => p.value)).toEqual([
    1,
    null,
    0,
  ]);
  expect(a.findings.map((f) => f.id)).toEqual([
    "milestones",
    "blockers",
    "undated",
  ]);
  expect(a.findings.flatMap((f) => f.rows).some((r) => r.id === "d")).toBe(
    false,
  );
  expect(analyse(data, true).entries.map((r) => r.id)).toEqual(["d"]);
});
it("keeps currencies separate and reports signed minor-unit sums", () => {
  const records = [
    row("a", "2025-01-02", { currency: "USD", amountMinor: 200 }),
    row("b", "2025-01-04", { currency: "USD", amountMinor: -25 }),
    row("c", "2025-01-03", { currency: "JPY", amountMinor: 70 }),
  ];
  const a = analyse({ sources: [source("p")], entries: records }, false);
  expect(a.series.map((s) => [s.unit, s.points[0].value])).toEqual([
    ["count", 3],
    ["JPY", 70],
    ["USD", 175],
  ]);
});
it("reports changes with source evidence and avoids productivity claims", () => {
  const data = {
    sources: [source("p"), source("t")],
    entries: [
      row("a", "2025-01-01", { status: "completed" }),
      row("b", "2025-01-01", { minutes: 120, sourceId: "t" }),
      row("c", "2025-02-01", { minutes: 30 }),
    ],
  };
  const a = analyse(data, false);
  expect(a.hours).toBe(2.5);
  expect(
    a.findings.find((f) => f.id === "overlap")?.rows.map((r) => r.id),
  ).toEqual(["a", "b"]);
  expect(a.findings.find((f) => f.id === "shift")?.title).toContain("1 fewer");
  expect(
    a.findings.every((f) => f.rows.length > 0 && !/productive/i.test(f.title)),
  ).toBe(true);
});
