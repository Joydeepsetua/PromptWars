import type { Analysis } from "../analysis/engine";
import type { Turn } from "../assistant/model";

export type Goal = {
  id: string;
  priority: string;
  outcome: string;
  habit: string;
  obstacle: string;
  review: string;
  milestones: string[];
  status: "suggested" | "accepted" | "rejected";
  origin: "Local" | "Gemini" | "Edited";
};
export type Progress = {
  id: string;
  workspaceId: string;
  sourceIds: string[];
  goals: Goal[];
  sections: string[];
  allowed: string[];
  note: string;
};
export function draft(
  id: string,
  priority: string,
  outcome: string,
  habit: string,
  obstacle: string,
  action: string,
): Goal {
  const milestones = [
    "Set a baseline and choose a tracking method.",
    action,
    "Review the first quarter and record one adjustment.",
    "Try the adjustment for four weeks.",
    action,
    "Compare the first two quarters against the target.",
    "Review the biggest obstacle and choose a fallback.",
    action,
    "Check progress against the annual target.",
    "Identify what still needs attention.",
    action,
    "Compare the outcome with the baseline and decide what to keep.",
  ];
  return {
    id,
    priority,
    outcome,
    habit,
    obstacle,
    review: "Monthly",
    milestones,
    status: "suggested",
    origin: "Local",
  };
}
export function recommendations(a: Analysis, team: boolean) {
  const has = (id: string) => a.findings.some((f) => f.id === id);
  const goals: Goal[] = [];
  if (has("blockers"))
    goals.push(
      draft(
        "blockers",
        "Resolve blocked work sooner",
        "Give every new blocker a next step within two working days.",
        team
          ? "Assign an owner and check progress at the weekly team review."
          : "Review stalled tasks every Friday and schedule a follow-up.",
        "External dependencies can delay resolution. Track the next contact date.",
        "Measure how long each new blocker waited for a next step.",
      ),
    );
  if (has("milestones"))
    goals.push(
      draft(
        "milestones",
        "Make completed work visible",
        "Document the impact of one completed item each quarter.",
        "Attach an outcome and a supporting example when marking work done.",
        "Repeated status updates can inflate totals. Count each deliverable once.",
        "Choose one completed item and record who benefited.",
      ),
    );
  if (has("undated") || a.coverage < 6)
    goals.push(
      draft(
        has("undated") ? "undated" : "coverage",
        "Improve record coverage",
        "Capture at least one dated reflection in each of the next twelve months.",
        "Add a recurring reminder on the last working day of each month.",
        "Gaps are easy to miss. If a date is uncertain, keep it explicitly unknown.",
        "Check that this month has a dated reflection.",
      ),
    );
  if (has("shift"))
    goals.push(
      draft(
        "shift",
        "Explain changes in workload",
        "Annotate each month-to-month change above 25% with a possible explanation.",
        "Compare record counts and actual outcomes at month end.",
        "A new data source can change the totals. Compare the same sources.",
        "Compare the last two months and record any change in logging habits.",
      ),
    );
  if (a.series.some((s) => s.label.startsWith("Net amount")))
    goals.push(
      draft(
        "finance",
        "Separate spending from transfers",
        "Review one statement per month in each tracked currency.",
        "Reconcile transactions and mark refunds before comparing months.",
        "Net totals can hide transfers. Check the original statements.",
        "Reconcile this month's largest category with the statement.",
      ),
    );
  if (!goals.length)
    goals.push(
      draft(
        "coverage",
        "Connect activity with outcomes",
        "Capture one outcome alongside the activity log each month.",
        "Choose one meaningful result during a monthly review.",
        "Volume may increase without progress. Compare outcomes separately.",
        "Attach a concrete result to this month's review.",
      ),
    );
  return goals;
}
export function currentTurns(a: Analysis, turns: Turn[]) {
  return turns.filter(
    (t) =>
      t.decision === "accepted" &&
      t.sourceIds.length === a.names.size &&
      t.sourceIds.every((id) => a.names.has(id)),
  );
}
export function initialProgress(a: Analysis, team: boolean): Progress {
  const workspaceId = a.entries[0].workspaceId;
  return {
    id: workspaceId + (a.demo ? "-sample" : "-personal"),
    workspaceId,
    sourceIds: Array.from(a.names.keys()).sort(),
    goals: recommendations(a, team),
    sections: [
      "summary",
      "milestones",
      "months",
      "challenges",
      "lesson",
      "next",
    ],
    allowed: [],
    note: "",
  };
}
export function reason(a: Analysis, id: string) {
  if (id === "finance")
    return {
      title: "Dated transactions with recorded currency",
      rows: a.dated.filter((r) => r.amountMinor !== null),
    };
  return (
    a.findings.find((f) => f.id === id) ?? {
      title: a.coverage + " months contain dated records",
      rows: a.entries,
    }
  );
}
