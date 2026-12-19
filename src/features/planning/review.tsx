import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { Button } from "@/components/ui/button";
import type { Analysis, Dataset } from "../analysis/engine";
import { conversations, reviews } from "@/lib/storage/workspaces";
import type { Turn } from "../assistant/model";
import { initialProgress, currentTurns, type Progress } from "./model";
import { Planner } from "./planner";
import { StoryView } from "../reporting/story-view";

export function ReviewSpace({
  analysis: a,
  year,
  team,
  data,
  story,
}: {
  analysis: Analysis;
  year: number;
  team: boolean;
  data: Dataset;
  story: boolean;
}) {
  const [fresh] = useState(() => initialProgress(a, team));
  const [value, set] = useState<Progress>();
  const [turns, receive] = useState<Turn[]>([]);
  const [status, notify] = useState("");
  const [dirty, mark] = useState(false);
  const [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    reviews
      .read(fresh.id)
      .then((saved) => {
        if (active) set(saved ?? fresh);
      })
      .catch(() => notify("Could not open the saved review."));
    const sub = liveQuery(() =>
      conversations.list(fresh.workspaceId, a.demo),
    ).subscribe({
      next: receive,
      error: () => notify("Unable to load accepted context."),
    });
    return () => {
      active = false;
      sub.unsubscribe();
    };
  }, [fresh, a.demo]);
  function change(next: Progress) {
    set(next);
    mark(true);
    notify("Unsaved changes");
  }
  async function save(next: Progress) {
    wait(true);
    try {
      await reviews.save(next, a.demo);
      set(next);
      mark(false);
      notify("Saved in this browser.");
    } catch {
      notify("Save failed. Check browser storage or reload the workspace.");
    } finally {
      wait(false);
    }
  }
  if (!value) return <p role="status">{status || "Opening review…"}</p>;
  if (value.sourceIds.join() !== fresh.sourceIds.join())
    return (
      <div className="panel">
        <h2>Sources have changed</h2>
        <p>
          Your earlier plan and privacy choices cover a different set of
          sources. Rebuilding replaces those drafts and resets sharing
          permissions.
        </p>
        <Button disabled={busy} onClick={() => save(fresh)}>
          Replace with a fresh review
        </Button>
        <p role="status">{status}</p>
      </div>
    );
  return (
    <>
      <div className="flex justify-between gap-3 flex-wrap items-center mb-6">
        <h2>{story ? year + " in review" : "Plan for " + (year + 1)}</h2>
        <div className="flex items-center flex-wrap gap-3">
          <span className="text-sm text-muted" role="status">
            {status}
          </span>
          <Button disabled={busy || !dirty} onClick={() => save(value)}>
            Save {story ? "story settings" : "plan"}
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Delete the saved plan, story settings and dedication for this dataset?",
                )
              )
                void reviews
                  .clear(fresh.id)
                  .then(() => {
                    set(fresh);
                    mark(false);
                    notify("Review reset.");
                  })
                  .catch(() => notify("Could not reset the review."));
            }}
          >
            Reset review
          </Button>
        </div>
      </div>
      <fieldset className="min-w-0" disabled={busy}>
        {story ? (
          <StoryView
            data={data}
            progress={value}
            year={year}
            demo={a.demo}
            change={change}
          />
        ) : (
          <Planner
            year={year}
            analysis={a}
            team={team}
            goals={value.goals}
            accepted={currentTurns(a, turns)}
            change={(goals) => change({ ...value, goals })}
          />
        )}
      </fieldset>
    </>
  );
}
