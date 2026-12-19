import { navigate, WorkspaceLink } from "../workspace/navigation";
import type { Workspace } from "../workspace/model";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useMemo } from "react";
import { liveQuery } from "dexie";
import {
  ArrowUpRight,
  BarChart3,
  FileText,
  CalendarDays,
  CircleCheck,
  Clock3,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { imports } from "@/lib/storage/workspaces";
import type { Entry } from "../ingestion/model";
import { Rows } from "../ingestion/review";
import {
  analyse,
  defaultTimelineIndex,
  display,
  type Dataset,
  type Analysis,
  type Series,
} from "./engine";
import type { ChatInput } from "../assistant/model";
import { Reflection } from "./reflection";

const Assistant = dynamic(() => import("../assistant/assistant").then((m) => m.Assistant), {
  loading: () => <p role="status">Opening chat…</p>,
});
const ReviewSpace = dynamic(() => import("../planning/review").then((m) => m.ReviewSpace), {
  loading: () => <p role="status">Opening review…</p>,
});

export type Inspect = (title: string, rows: Entry[]) => void;
function Evidence({
  title,
  rows,
  names,
  close,
}: {
  title: string;
  rows: Entry[];
  names: Map<string, string>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="w-[min(94vw,40rem)]"
      ref={dialog}
      onClose={close}
      aria-labelledby="evidence-heading"
    >
      <div className="flex items-center justify-between">
        <span className="eyebrow">Source records</span>
        <Button variant="secondary" onClick={() => dialog.current?.close()}>
          Close
        </Button>
      </div>
      <h2 id="evidence-heading" className="mt-5">
        {title}
      </h2>
      <p>{rows.length} supporting records</p>
      {rows.slice(page * 8, page * 8 + 8).map((row) => (
        <details className="border-b border-line py-3 break-words" key={row.id}>
          <summary className="cursor-pointer text-primary">
            {names.get(row.sourceId)} · {row.location} · {row.date ?? "Undated"}
          </summary>
          <Rows rows={[{ ...row, title: "", notes: "" }]} />
          <p className="whitespace-pre-wrap">
            {row.title} {row.notes}
          </p>
        </details>
      ))}
      {rows.length > 8 && (
        <div className="flex justify-between mt-4">
          <Button
            variant="secondary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            disabled={(page + 1) * 8 >= rows.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </dialog>
  );
}
function Timeline({ series, inspect }: { series: Series[]; inspect: Inspect }) {
  const [choice, select] = useState<string>();
  const chosen = series.findIndex((item) => item.label === choice);
  const index = chosen < 0 ? defaultTimelineIndex(series) : chosen;
  const { label, unit, points } = series[index];
  const values = points.map((p) => p.value ?? 0);
  const low = Math.min(...values, 0),
    high = Math.max(...values, 0);
  const scale = 140 / (high - low || 1);
  const zero = 10 + high * scale;
  return (
    <div className="panel overview-timeline min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Monthly timeline</h2>
        <select
          aria-label="Timeline measure"
          className="w-auto max-w-full text-sm py-2 mt-0"
          value={index}
          onChange={(e) => select(series[Number(e.target.value)].label)}
        >
          {series.map((s, i) => (
            <option key={s.label} value={i}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto pb-3">
        <div className="grid grid-cols-12 gap-1 min-w-[640px]">
          {points.map(({ month, value, rows }) => {
            const shown = value === null ? "No data" : display(value, unit);
            const y = zero - (value ?? 0) * scale;
            return (
              <button
                key={month}
                disabled={value === null}
                title={month + " · " + shown}
                aria-label={month + " · " + shown}
                className="group rounded-lg py-2 text-sm hover:bg-white/5 focus-visible:outline-offset-[-2px]"
                onClick={() =>
                  inspect(month + " · " + label + " · " + shown, rows)
                }
              >
                <span className="block truncate text-xs text-muted">
                  {value === null ? "—" : shown}
                </span>
                <svg
                  viewBox="0 0 40 160"
                  className="w-full h-32"
                  aria-hidden="true"
                  preserveAspectRatio="none"
                >
                  <path d={"M0 " + zero + "H40"} stroke="#555675" />
                  {value !== null && (
                    <rect
                      className="group-hover:fill-white"
                      x="7"
                      width="26"
                      rx="4"
                      y={Math.min(zero, y)}
                      height={Math.max(2, Math.abs(y - zero))}
                      fill={
                        value < 0
                          ? "#fda4af"
                          : unit === "count"
                            ? "#af9af8"
                            : "#67d9ed"
                      }
                    />
                  )}
                </svg>
                {month}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-xs">
        Select a month to see records. A dash means no data.{" "}
        {unit === "hours"
          ? "Times may overlap."
          : unit === "count"
            ? ""
            : "Amounts include credits and refunds."}
      </p>
    </div>
  );
}
function Highlights({
  analysis,
  inspect,
}: {
  analysis: Analysis;
  inspect: Inspect;
}) {
  const [expanded, expand] = useState(false);
  const { findings } = analysis;
  return (
    <div className="panel min-w-0">
      <h2>Highlights</h2>
      {!findings.length && (
        <p>There isn’t enough comparable data to identify patterns yet.</p>
      )}
      {(expanded ? findings : findings.slice(0, 3)).map((f) => (
        <button
          key={f.id}
          onClick={() => inspect(f.title, f.rows)}
          className="block text-left border-t border-line w-full py-4 hover:text-primary"
        >
          <ArrowUpRight
            size={17}
            className="float-right ml-2 text-primary"
            aria-hidden
          />
          <strong className="block break-words">{f.title}</strong>
          <span className="block text-sm mt-1 text-muted">{f.limit}</span>
        </button>
      ))}
      {findings.length > 3 && (
        <Button
          variant="secondary"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded
            ? "Show fewer"
            : "See all " + findings.length + " highlights"}
        </Button>
      )}
    </div>
  );
}
function Overview({
  analysis: a,
  chat,
}: {
  analysis: Analysis;
  chat: boolean;
}) {
  const [evidence, open] = useState<{ title: string; rows: Entry[] }>();
  const [target, setTarget] = useState<ChatInput["challenge"]>(null);
  const inspect: Inspect = (title, rows) => open({ title, rows });
  const [wasChat, setWasChat] = useState(chat);
  if (wasChat !== chat) {
    setWasChat(chat);
    if (!chat) setTarget(null);
  }
  const cards = [
    {
      label: "Records",
      value: a.entries.length,
      rows: a.entries,
      icon: FileText,
    },
    {
      label: "Months covered",
      value: a.coverage + " / 12",
      rows: a.dated,
      icon: CalendarDays,
    },
    {
      label: "Completed items",
      value: a.done.length,
      rows: a.done.length ? a.done : a.projects,
      icon: CircleCheck,
    },
    {
      label: "Logged time",
      value: a.hours === null ? "—" : display(a.hours, "hours"),
      rows: a.durations,
      icon: Clock3,
    },
  ];
  return (
    <>
      {chat ? (
        <Assistant
          analysis={a}
          inspect={inspect}
          target={target}
          onTarget={setTarget}
        />
      ) : (
        <div className="grid min-w-0 gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3">
            {cards
              .filter((c) => c.rows.length)
              .map(({ label, value, rows, icon: Icon }) => (
                <button
                  key={label}
                  onClick={() => inspect(label, rows)}
                  className="text-left bg-surface rounded-2xl border border-line p-4 hover:border-primary"
                >
                  <span className="flex items-center gap-2 text-sm text-muted">
                    <Icon size={16} className="text-primary" aria-hidden />
                    {label}
                  </span>
                  <span className="block mt-2 font-semibold text-2xl tabular-nums">
                    {value}
                  </span>
                </button>
              ))}
          </div>
          {a.coverage ? (
            <Timeline series={a.series} inspect={inspect} />
          ) : (
            <p>
              These records have no dates. Ask Yearly can still search their
              text.
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] items-start">
            <Highlights analysis={a} inspect={inspect} />
            <div className="panel min-w-0 bg-linear-to-br from-violet-400/10 to-transparent">
              <Sparkles className="text-primary" aria-hidden />
              <h2>Explore your year</h2>
              <p>
                Ask a question about your records or follow up on a highlight.
              </p>
              <WorkspaceLink
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-sm text-[#19132e] hover:bg-violet-200"
                section="chat"
              >
                Open chat <ArrowUpRight size={16} />
              </WorkspaceLink>
              {a.coverage >= 2 && (
                <details className="border-t border-line mt-5 pt-4">
                  <summary className="text-primary text-sm">
                    Get an AI reflection
                  </summary>
                  <Reflection
                    analysis={a}
                    inspect={inspect}
                    challenge={(value) => {
                      setTarget(value);
                      navigate("chat");
                    }}
                  />
                </details>
              )}
            </div>
          </div>
        </div>
      )}
      {evidence && (
        <Evidence {...evidence} names={a.names} close={() => open(undefined)} />
      )}
    </>
  );
}
type View = { workspace?: Workspace; section?: string };
export function Results({
  data,
  workspace,
  section,
  mode = false,
  onModeChange,
}: View & { data: Dataset; mode?: boolean; onModeChange?: (demo: boolean) => void }) {
  const hasReal = data.sources.some((s) => !s.demo),
    hasDemo = data.sources.some((s) => s.demo);
  const demo = hasDemo && (!hasReal || mode);
  const analysis = useMemo(() => analyse(data, demo), [data, demo]);
  return (
    <div className="my-5">
      <div className="flex flex-wrap gap-4 justify-between items-center mb-5">
        <span className="eyebrow">
          {demo ? "Sample data" : "Your data"} · {analysis.names.size}{" "}
          {analysis.names.size === 1 ? "source" : "sources"}
        </span>
        {hasDemo && hasReal && onModeChange && (
          <Button variant="secondary" onClick={() => onModeChange(!demo)}>
            View {demo ? "your" : "sample"} data
          </Button>
        )}
      </div>
      {workspace && (section === "planner" || section === "story") ? (
        <ReviewSpace
          key={Array.from(analysis.names.keys()).join(",")}
          analysis={analysis}
          year={workspace.year}
          team={workspace.kind === "Team"}
          data={data}
          story={section === "story"}
        />
      ) : (
        <Overview
          key={Array.from(analysis.names.keys()).join(",")}
          analysis={analysis}
          chat={section === "chat"}
        />
      )}
    </div>
  );
}
export function Dashboard({ id, workspace, section }: View & { id: string }) {
  const [mode, setMode] = useState(false);
  const [data, set] = useState<Dataset>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    const sub = liveQuery(() => imports.snapshot(id, mode)).subscribe({
      next: set,
      error: () => fail(true),
    });
    return () => sub.unsubscribe();
  }, [id, mode]);
  if (failed)
    return (
      <p role="alert">Analysis unavailable. Reload to retry local storage.</p>
    );
  if (!data) return <p role="status">Calculating your year…</p>;
  if (!data.entries.length)
    return (
      <div className="panel mt-6 text-center">
        <BarChart3 className="mx-auto text-primary" aria-hidden />
        <h2>Start your year in review</h2>
        <p>Add a file or try the sample data to explore your workspace.</p>
        <WorkspaceLink
          className="inline-block rounded-xl bg-primary text-[#19132e] font-semibold px-5 py-3 text-sm"
          section="import"
        >
          Go to Import
        </WorkspaceLink>
      </div>
    );
  return (
    <Results
      data={data}
      workspace={workspace}
      section={section}
      mode={mode}
      onModeChange={(next) => {
        set(undefined);
        setMode(next);
      }}
    />
  );
}
