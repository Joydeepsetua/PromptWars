import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Dataset } from "../analysis/engine";
import type { Progress } from "../planning/model";
import { buildStory, chapters, storyAnalysis, type Snapshot } from "./story";
import { createFile, download } from "./export";
function Slide({ report, index }: { report: Snapshot; index: number }) {
  const card = report.pages[index];
  return (
    <div className={"story-slide " + (index % 2 ? "sea" : "")}>
      <div className="eyebrow">
        Yearly · {report.year} {report.demo ? "· Sample data" : ""}
      </div>
      <div className="relative my-12">
        <div className="text-lg text-muted">{card.title}</div>
        <h2 className="text-4xl sm:text-5xl tracking-tight leading-tight">
          {card.headline}
        </h2>
        <p className="max-w-xl text-lg whitespace-pre-wrap break-words">
          {card.body}
        </p>
      </div>
      <div className="text-sm text-muted">
        {String(index + 1).padStart(2, "0")} / {report.pages.length}
      </div>
    </div>
  );
}
function Preview({ report }: { report: Snapshot }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, set] = useState(0);
  const [busy, wait] = useState(false);
  const [status, notify] = useState("");
  const [approved, approve] = useState(false);
  const shareable =
    typeof navigator !== "undefined" && typeof navigator.share === "function";
  function move(offset: number) {
    set((n) => Math.max(0, Math.min(report.pages.length - 1, n + offset)));
  }
  async function send(format: "html" | "pdf", share = false) {
    wait(true);
    notify("");
    try {
      const file = await createFile(report, format);
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        notify("Shared.");
      } else {
        download(file);
        notify(
          share
            ? "File sharing unavailable. Download started."
            : "Download started.",
        );
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        notify("Export failed. Try downloading the HTML report.");
    } finally {
      wait(false);
    }
  }
  const controls = (
    <div className="flex items-center justify-between gap-4 mt-4">
      <Button
        aria-label="Previous chapter"
        variant="secondary"
        disabled={!page}
        onClick={() => move(-1)}
      >
        <ArrowLeft size={16} />
      </Button>
      <span aria-live="polite">
        {page + 1} / {report.pages.length}
      </span>
      <Button
        aria-label="Next chapter"
        variant="secondary"
        disabled={page === report.pages.length - 1}
        onClick={() => move(1)}
      >
        <ArrowRight size={16} />
      </Button>
    </div>
  );
  return (
    <div className="min-w-0">
      <Slide report={report} index={page} />
      {controls}
      <dialog
        className="story-mode"
        ref={dialog}
        aria-label="Year in review presentation"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") move(1);
          if (e.key === "ArrowLeft") move(-1);
        }}
      >
        <div className="flex justify-end mb-4">
          <Button
            aria-label="Exit presentation"
            variant="secondary"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </Button>
        </div>
        <Slide report={report} index={page} />
        {controls}
      </dialog>
      <details className="mt-5">
        <summary>Review all included text</summary>
        {report.pages.map((p) => (
          <div key={p.key} className="border-b border-line my-4">
            <strong>{p.headline}</strong>
            <p className="break-words">{p.body}</p>
          </div>
        ))}
      </details>
      <label className="block my-5">
        <input
          type="checkbox"
          checked={approved}
          onChange={(e) => approve(e.target.checked)}
        />
        I reviewed all {report.pages.length} chapters for sharing.
      </label>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => dialog.current?.showModal()}>
          Present
        </Button>
        <Button disabled={!approved || busy} onClick={() => send("pdf")}>
          Download PDF
        </Button>
        <Button
          disabled={!approved || busy}
          variant="secondary"
          onClick={() => send("html")}
        >
          Download HTML
        </Button>
        {shareable && (
          <Button
            disabled={!approved || busy}
            variant="secondary"
            onClick={() => send("pdf", true)}
          >
            Share PDF
          </Button>
        )}
      </div>
      <p role="status">{busy ? "Preparing report…" : status}</p>
    </div>
  );
}
export function StoryView({
  data,
  progress,
  year,
  demo,
  change,
}: {
  data: Dataset;
  progress: Progress;
  year: number;
  demo: boolean;
  change: (value: Progress) => void;
}) {
  const analysis = useMemo(
    () => storyAnalysis(data, progress.workspaceId, progress.allowed, demo),
    [data, progress.workspaceId, progress.allowed, demo],
  );
  const report = useMemo(
    () => buildStory(analysis, progress, year),
    [analysis, progress, year],
  );
  function toggle(field: "allowed" | "sections", id: string) {
    const values = progress[field];
    change({
      ...progress,
      [field]: values.includes(id)
        ? values.filter((v) => v !== id)
        : [...values, id],
    });
  }
  return (
    <div className="grid lg:grid-cols-[19rem_1fr] gap-6">
      <div className="panel min-w-0">
        <h2>Story privacy</h2>
        <p>
          Choose sources for aggregate statistics. Raw text, filenames, private
          goals, conversations and financial rows are excluded.
        </p>
        <fieldset className="grid gap-3 min-w-0">
          <legend className="eyebrow mb-4">Allowed sources</legend>
          {data.sources
            .filter((s) => s.demo === demo)
            .map((source) => (
              <label className="break-all" key={source.id}>
                <input
                  type="checkbox"
                  checked={progress.allowed.includes(source.id)}
                  onChange={() => toggle("allowed", source.id)}
                />
                {source.name}
              </label>
            ))}
        </fieldset>
        <fieldset className="grid gap-3 mt-7">
          <legend className="eyebrow mb-4">Chapters</legend>
          {Object.entries(chapters).map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={progress.sections.includes(key)}
                onChange={() => toggle("sections", key)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {progress.sections.includes("note") && (
          <label className="block mt-4">
            Public dedication · Included verbatim
            <textarea
              className="editor"
              maxLength={320}
              value={progress.note}
              onChange={(e) => change({ ...progress, note: e.target.value })}
            />
          </label>
        )}
        <p className="text-sm">
          Chapters without supporting data are omitted. Next year uses general
          themes from accepted nonfinancial goals when all sources are selected.
        </p>
      </div>
      {report.pages.length ? (
        <Preview key={JSON.stringify(report)} report={report} />
      ) : (
        <div className="panel self-start">
          <h2>Build your story</h2>
          <p>
            Choose at least one source with nonfinancial records and a supported
            chapter. Review the preview before exporting.
          </p>
        </div>
      )}
    </div>
  );
}
