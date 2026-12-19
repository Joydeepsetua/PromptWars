import { it, expect } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { useState } from "react";
import { analyse } from "@/features/analysis/engine";
import { sampleProjects } from "@/features/ingestion/sample";
import { normalize, suggest } from "@/features/ingestion/model";
import { jsonGrid } from "@/features/ingestion/parse";
import { initialProgress, reason } from "@/features/planning/model";
import { Planner } from "@/features/planning/planner";
import { snapshot, html } from "@/features/reporting/story";
import { StoryView } from "@/features/reporting/story-view";
const grid = jsonGrid(JSON.stringify(sampleProjects(2025)));
const settings = suggest(grid.headers, "private.json");
const entries = normalize(grid, settings, 2025).records.map((row, i) => ({
  ...row,
  id: String(i),
  workspaceId: "w",
  sourceId: "s",
  fingerprint: String(i),
}));
const source = {
  id: "s",
  workspaceId: "w",
  name: "private.json",
  demo: false,
  count: entries.length,
  digest: "digest",
  createdAt: 1,
  settings,
};
const data = { entries, sources: [source] };
const a = analyse(data, false);
const progress = initialProgress(a, false);

it("references supporting evidence and gives each priority a full year of milestones", () => {
  for (const goal of progress.goals) {
    expect(reason(a, goal.id).rows.length).toBeGreaterThan(0);
    expect(goal.milestones).toHaveLength(12);
  }
});
it("accepts an edited outcome and can reject it", () => {
  function Editor() {
    const [goals, set] = useState(progress.goals);
    return (
      <Planner
        year={2025}
        analysis={a}
        goals={goals}
        team={false}
        accepted={[]}
        change={set}
      />
    );
  }
  try {
    render(<Editor />);
    fireEvent.change(screen.getByLabelText("Measurable outcome"), {
      target: { value: "Review within two days" },
    });
    fireEvent.click(screen.getByText("Accept goal"));
    expect(screen.getByText("Edited · accepted")).toBeTruthy();
    fireEvent.click(screen.getByText("Reject goal"));
    expect(screen.getByText("Edited · rejected")).toBeTruthy();
  } finally {
    cleanup();
  }
});
it("starts private and recalculates only from included nonfinancial rows", () => {
  expect(snapshot(data, progress, 2025, false).pages).toHaveLength(0);
  const mixed = {
    entries: [
      ...entries,
      { ...entries[0], sourceId: "t", title: "Hidden" },
      { ...entries[1], amountMinor: 900000, currency: "INR" },
    ],
    sources: [source, { ...source, id: "t", name: "sensitive" }],
  };
  const draft = {
    ...progress,
    allowed: ["s"],
    note: "Hidden note",
    goals: progress.goals.map((g) => ({
      ...g,
      status: "accepted" as const,
      priority: "Sensitive plan",
    })),
  };
  const result = snapshot(mixed, draft, 2025, false);
  expect(result.pages[0].headline).toBe("17 records");
  expect(JSON.stringify(result)).not.toMatch(
    /Hidden|900000|private|Sensitive|Garden|digest|Operations/,
  );
  expect(snapshot(data, draft, 2025, true).pages).toHaveLength(0);
  const text = html(
    snapshot(
      data,
      { ...draft, sections: ["note"], note: "<script>alert(1)</script>" },
      2025,
      false,
    ),
  );
  expect(text).toContain("&lt;script&gt;");
  expect(text).not.toMatch(/<script|17 records|private.json|Garden/);
});
it("resets export consent when chapter visibility changes", () => {
  function Editor() {
    const [value, set] = useState(progress);
    return (
      <StoryView
        progress={value}
        change={set}
        year={2025}
        data={data}
        demo={false}
      />
    );
  }
  try {
    render(<Editor />);
    fireEvent.click(screen.getByLabelText("private.json"));
    const button = () =>
      screen.getByRole("button", { name: "Download PDF" }) as HTMLButtonElement;
    expect(button().disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed all/));
    expect(button().disabled).toBe(false);
    fireEvent.click(screen.getByLabelText("Monthly highlights"));
    expect(button().disabled).toBe(true);
  } finally {
    cleanup();
  }
});
