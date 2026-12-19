import { useState } from "react";
import { Button } from "@/components/ui/button";
import { months, type Analysis } from "../analysis/engine";
import type { Turn } from "../assistant/model";
import { planOutput } from "./contract";
import { reason, type Goal } from "./model";
import { Rows } from "../ingestion/review";

export function Planner({
  year,
  analysis,
  goals,
  team,
  accepted,
  change,
}: {
  year: number;
  analysis: Analysis;
  goals: Goal[];
  team: boolean;
  accepted: Turn[];
  change: (goals: Goal[]) => void;
}) {
  const [selected, select] = useState(0);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [share, setShare] = useState(false);
  const [candidate, propose] = useState<Goal>();
  const goal = goals[selected];
  const evidence = reason(analysis, goal.id);
  const payload = {
    consent: true,
    topic: goal.id,
    team,
    observedMonths: analysis.coverage,
    evidenceCount: evidence.rows.length,
    context: share ? accepted.slice(-3).map((t) => t.question) : [],
  };
  function update(patch: Partial<Goal>) {
    change(goals.map((g, i) => (i === selected ? { ...g, ...patch } : g)));
  }
  function edit(patch: Partial<Goal>) {
    update({ ...patch, status: "suggested", origin: "Edited" });
  }
  async function generate() {
    wait(true);
    fail("");
    try {
      const result = await fetch("/api/ai/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!result.ok) throw Error();
      propose({
        ...goal,
        ...planOutput.parse(await result.json()),
        origin: "Gemini",
        status: "suggested",
      });
    } catch {
      fail(
        "No verified suggestion was returned. Your current plan is unchanged.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
      <aside className="grid content-start gap-3">
        <div className="eyebrow">{year + 1} priorities</div>
        <p>
          {goals.filter((g) => g.status === "accepted").length} of{" "}
          {goals.length} accepted
        </p>
        {goals.map((g, i) => (
          <button
            key={g.id}
            disabled={busy}
            className="text-left p-4 rounded-xl border border-line aria-pressed:border-primary aria-pressed:bg-primary/10 break-words"
            aria-pressed={selected === i}
            onClick={() => {
              select(i);
              propose(undefined);
              fail("");
              setShare(false);
            }}
          >
            <span className="block text-sm text-muted mb-1">
              0{i + 1} · {g.status}
            </span>
            {g.priority || "Untitled goal"}
          </button>
        ))}
      </aside>
      <div className="panel min-w-0">
        <span className="eyebrow">
          {goal.origin} · {goal.status}
        </span>
        <h2>{goal.priority || "Untitled goal"}</h2>
        <details className="mb-4">
          <summary className="cursor-pointer text-primary">
            Why this goal? {evidence.title}
          </summary>
          <p>
            First {Math.min(5, evidence.rows.length)} of {evidence.rows.length}{" "}
            supporting records
          </p>
          <Rows rows={evidence.rows.slice(0, 5)} />
        </details>
        {accepted.length > 0 && (
          <details className="mb-4">
            <summary className="cursor-pointer">
              Accepted context · User reports
            </summary>
            {accepted.map((t) => (
              <p className="break-words" key={t.id}>
                {t.question}
              </p>
            ))}
          </details>
        )}
        <fieldset disabled={busy} className="grid gap-4 min-w-0">
          {(["priority", "outcome", "habit", "obstacle"] as const).map(
            (key, i) => (
              <label key={key}>
                {
                  [
                    "Priority",
                    "Measurable outcome",
                    "Habit",
                    "Obstacle and response",
                  ][i]
                }
                <textarea
                  className="editor"
                  maxLength={240}
                  rows={2}
                  value={goal[key]}
                  onChange={(e) => edit({ [key]: e.target.value })}
                />
              </label>
            ),
          )}
          <label>
            Review interval
            <select
              value={goal.review}
              onChange={(e) => edit({ review: e.target.value })}
            >
              {["Weekly", "Monthly", "Quarterly"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <details>
            <summary className="cursor-pointer text-primary">
              12 monthly milestones
            </summary>
            <div className="grid gap-3 sm:grid-cols-2 mt-4">
              {goal.milestones.map((m, i) => (
                <label key={i}>
                  {months[i]} {year + 1}
                  <textarea
                    className="editor text-sm"
                    rows={3}
                    maxLength={240}
                    value={m}
                    onChange={(e) =>
                      edit({
                        milestones: goal.milestones.map((v, j) =>
                          i === j ? e.target.value : v,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
          <div className="flex gap-3 flex-wrap">
            <Button
              disabled={
                ![
                  goal.priority,
                  goal.outcome,
                  goal.habit,
                  goal.obstacle,
                  ...goal.milestones,
                ].every((s) => s.trim())
              }
              onClick={() => update({ status: "accepted" })}
            >
              Accept goal
            </Button>
            <Button
              variant="secondary"
              onClick={() => update({ status: "rejected" })}
            >
              Reject goal
            </Button>
          </div>
          <details className="border-t border-line pt-4">
            <summary className="cursor-pointer">
              Request a Gemini alternative
            </summary>
            <p>
              Only the following request goes to Google through Yearly. Your
              current draft stays local.
            </p>
            {accepted.length > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={share}
                  onChange={(e) => {
                    setShare(e.target.checked);
                    propose(undefined);
                  }}
                />{" "}
                Include up to three accepted user corrections
              </label>
            )}
            <pre className="my-3 whitespace-pre-wrap break-all text-xs">
              {JSON.stringify(payload, null, 2)}
            </pre>
            <Button variant="secondary" onClick={generate}>
              {busy ? "Generating…" : "Send to Gemini"}
            </Button>
            {error && <p role="alert">{error}</p>}
            {candidate && (
              <div className="my-4 break-words">
                <strong>Gemini proposal · {candidate.priority}</strong>
                <p>{candidate.outcome}</p>
                <p>{candidate.habit}</p>
                <p>{candidate.obstacle}</p>
                <ol className="grid gap-2 mb-4">
                  {candidate.milestones.map((m, i) => (
                    <li key={i}>
                      {months[i]} · {m}
                    </li>
                  ))}
                </ol>
                <Button
                  onClick={() => {
                    update(candidate);
                    propose(undefined);
                  }}
                >
                  Replace draft
                </Button>{" "}
                <Button variant="secondary" onClick={() => propose(undefined)}>
                  Discard
                </Button>
              </div>
            )}
          </details>
        </fieldset>
      </div>
    </div>
  );
}
