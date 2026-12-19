import type { Workspace } from "../workspace/model";
import { ReviewSpace } from "../planning/review";
import { useEffect, useRef, useState, useMemo } from "react";
import { liveQuery } from "dexie";
import { ArrowUpRight, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { imports } from "@/lib/storage/workspaces";
import type { Entry } from "../ingestion/model";
import { Rows } from "../ingestion/review";
import {
  analyse,
  display,
  type Dataset,
  type Analysis,
  type Series,
} from "./engine";
import { Assistant } from "../assistant/assistant";
import type { ChatInput } from "../assistant/model";
import { Reflection } from "./reflection";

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
  const [index, select] = useState(0);
  const { label, unit, points } = series[index] ?? series[0];
  const values = points.map((p) => p.value ?? 0);
  const low = Math.min(...values, 0),
    high = Math.max(...values, 0);
  const scale = 140 / (high - low || 1);
  const zero = 10 + high * scale;
  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Monthly timeline</h2>
        <select
          aria-label="Timeline measure"
          className="w-auto max-w-full"
          value={index}
          onChange={(e) => select(+e.target.value)}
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
                  className="w-full h-44"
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
      <p className="text-sm">
        Select a month for exact values and evidence. A dash means no usable
        observations.{" "}
        {unit === "hours"
          ? "Durations may overlap."
          : unit === "count"
            ? "Counts reflect imported rows, including repeated updates."
            : "Signed amounts include any credits or refunds."}
      </p>
    </div>
  );
}
function Overview({ analysis: a }: { analysis: Analysis }) {
  const [evidence, open] = useState<{ title: string; rows: Entry[] }>();
  const [showChat, toggle] = useState(false);
  const [target, setTarget] = useState<ChatInput["challenge"]>(null);
  const inspect: Inspect = (title, rows) => open({ title, rows });
  const cards: [string, string, Entry[]][] = [
    ["Dated records", String(a.dated.length), a.dated],
    ["Months observed", a.coverage + " / 12", a.dated],
    [
      "Completed items",
      a.projects.length ? String(a.done.length) : "Unavailable",
      a.done.length ? a.done : a.projects,
    ],
    [
      "Logged hours",
      a.durations.length && a.hours !== null
        ? display(a.hours, "hours")
        : "Unavailable",
      a.durations,
    ],
  ];
  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(([label, value, rows]) => (
          <button
            key={label}
            disabled={!rows.length}
            className="text-left bg-surface rounded-2xl border border-line p-4 enabled:hover:border-primary disabled:cursor-default"
            onClick={() => inspect(label, rows)}
          >
            <span className="text-sm text-muted">{label}</span>
            <span className="block font-semibold mt-3 text-lg sm:text-2xl tabular-nums break-words">
              {value}
            </span>
          </button>
        ))}
      </div>
      {a.coverage ? (
        <Timeline series={a.series} inspect={inspect} />
      ) : (
        <p>No usable dates. Reimport with a mapped date to see a timeline.</p>
      )}
      {!a.series.some((s) => s.label.startsWith("Net amount")) && (
        <p className="text-sm">
          Spending trends unavailable · No dated amounts with currency.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel min-w-0">
          <h2>What the records show</h2>
          {a.findings.length === 0 && (
            <p>There is too little comparable information for a pattern yet.</p>
          )}
          {a.findings.map((f) => (
            <button
              key={f.id}
              onClick={() => inspect(f.title, f.rows)}
              className="block text-left border-t border-line w-full py-5 hover:text-primary"
            >
              <ArrowUpRight size={18} className="float-right" />
              <span className="eyebrow">Measured · {f.strength}</span>
              <strong className="block my-2 break-words">{f.title}</strong>
              <span className="text-sm text-muted">{f.limit}</span>
            </button>
          ))}
        </div>
        <div className="min-w-0">
          {a.coverage > 0 && (
            <Button
              className="w-full mb-4"
              onClick={() => {
                toggle(!showChat);
                setTarget(null);
              }}
            >
              {showChat ? "Close assistant" : "Ask Yearly"}
            </Button>
          )}
          <Reflection
            analysis={a}
            inspect={inspect}
            challenge={(value) => {
              toggle(true);
              setTarget(value);
            }}
          />
        </div>
      </div>
      {showChat && (
        <Assistant
          analysis={a}
          inspect={inspect}
          target={target}
          onTarget={setTarget}
        />
      )}
      {evidence && (
        <Evidence {...evidence} names={a.names} close={() => open(undefined)} />
      )}
    </div>
  );
}
type View = { workspace?: Workspace; section?: string };
export function Results({
  data,
  workspace,
  section,
}: View & { data: Dataset }) {
  const [mode, setMode] = useState(false);
  const hasReal = data.sources.some((s) => !s.demo),
    hasDemo = data.sources.some((s) => s.demo);
  const demo = hasDemo && (!hasReal || mode);
  const analysis = useMemo(() => analyse(data, demo), [data, demo]);
  return (
    <div className="my-7">
      <div className="flex flex-wrap gap-4 justify-between items-center mb-5">
        <span className="eyebrow">
          {demo ? "Sample data" : "Your data"} · {analysis.names.size} sources ·{" "}
          {analysis.entries.length} records
        </span>
        {hasDemo && hasReal && (
          <Button variant="secondary" onClick={() => setMode(!demo)}>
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
        />
      )}
    </div>
  );
}
export function Dashboard({ id, workspace, section }: View & { id: string }) {
  const [data, set] = useState<Dataset>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    const sub = liveQuery(() => imports.snapshot(id)).subscribe({
      next: set,
      error: () => fail(true),
    });
    return () => sub.unsubscribe();
  }, [id]);
  if (failed)
    return (
      <p role="alert">Analysis unavailable. Reload to retry local storage.</p>
    );
  if (!data) return <p role="status">Calculating your year…</p>;
  if (!data.entries.length)
    return (
      <div className="mt-6 flex items-center gap-3 text-muted">
        <BarChart3 />
        <a className="text-primary underline" href={"#" + id + "/import"}>
          Import records to unlock this workspace.
        </a>
      </div>
    );
  return <Results data={data} workspace={workspace} section={section} />;
}
