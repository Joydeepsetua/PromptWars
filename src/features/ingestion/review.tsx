import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { imports } from "@/lib/storage/workspaces";
import {
  fields,
  kinds,
  normalize,
  suggest,
  type Settings,
  type Grid,
  type Candidate,
} from "./model";
import type { Workspace } from "../workspace/model";

export function Rows({ rows }: { rows: Candidate[] }) {
  return (
    <ol className="divide-y divide-line text-sm">
      {rows.map((row) => (
        <li className="py-3 break-words" key={row.location}>
          <span className="text-muted">
            {row.location} · {row.date ?? "Undated"} ·{" "}
          </span>
          {[row.title, row.notes, row.project, row.category, row.status]
            .filter(Boolean)
            .map((s) => s.slice(0, 180))
            .join(" · ")}
          {row.minutes !== null && " · " + row.minutes + " min"}
          {row.amountMinor !== null &&
            " · " +
              new Intl.NumberFormat("en", {
                style: "currency",
                currency: row.currency,
                currencyDisplay: "code",
              }).format(
                row.amountMinor /
                  10 **
                    (new Intl.NumberFormat("en", {
                      style: "currency",
                      currency: row.currency,
                    }).resolvedOptions().maximumFractionDigits ?? 2),
              )}
        </li>
      ))}
    </ol>
  );
}
export type Loaded = { grid: Grid; digest: string };
export function Review({
  data,
  file,
  workspace,
  demo,
  finish,
}: {
  data: Loaded;
  file: File;
  workspace: Workspace;
  demo: boolean;
  finish: (message: string) => void;
}) {
  const { grid, digest } = data;
  const [settings, set] = useState(() => suggest(grid.headers, file.name));
  const [busy, working] = useState(false);
  const [error, fail] = useState("");
  const [duplicates, ask] = useState(0);
  const { records, issues } = useMemo(
    () => normalize(grid, settings, workspace.year),
    [grid, settings, workspace.year],
  );
  function update(change: Partial<Settings>) {
    set({ ...settings, ...change });
    ask(0);
    fail("");
  }
  async function save(policy: "review" | "skip" | "keep") {
    working(true);
    try {
      const result = await imports.save(
        {
          id: crypto.randomUUID(),
          name: file.name,
          workspaceId: workspace.id,
          createdAt: Date.now(),
          digest,
          count: 0,
          settings,
          demo,
        },
        records,
        policy,
      );
      if (!result.saved) ask(result.duplicates);
      else
        finish("Imported " + result.saved + " records from " + file.name + ".");
    } catch (err) {
      fail(
        err instanceof Error && err.name === "Error"
          ? err.message
          : "Unable to save. Check available browser storage.",
      );
    } finally {
      working(false);
    }
  }
  const { mapping } = settings;
  return (
    <fieldset disabled={busy} className="min-w-0 grid gap-4">
      <h3 className="break-all font-semibold">
        {demo ? "Sample · " : ""}
        {file.name}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
        <label>
          Record type
          <select
            value={settings.kind}
            onChange={(e) =>
              update({ kind: e.target.value as Settings["kind"] })
            }
          >
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        {mapping.date && (
          <label>
            Date order
            <select
              value={settings.order}
              onChange={(e) =>
                update({ order: e.target.value as Settings["order"] })
              }
            >
              <option value="ISO">Year first</option>
              <option value="DMY">Day first</option>
              <option value="MDY">Month first</option>
            </select>
          </label>
        )}
        {mapping.amount && (
          <label>
            Fallback currency
            <input
              maxLength={3}
              placeholder="INR, USD, EUR…"
              value={settings.currency}
              onChange={(e) =>
                update({ currency: e.target.value.toUpperCase() })
              }
            />
          </label>
        )}
        {mapping.duration && (
          <label>
            Duration unit
            <select
              value={settings.unit}
              onChange={(e) =>
                update({ unit: e.target.value as Settings["unit"] })
              }
            >
              <option>minutes</option>
              <option>hours</option>
            </select>
          </label>
        )}
      </div>
      <details open={grid.headers.length > 2}>
        <summary className="cursor-pointer text-primary">Map columns</summary>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-3">
          {fields.map((field) => (
            <label key={field} className="capitalize text-sm">
              {field}
              <select
                value={mapping[field]}
                onChange={(e) =>
                  update({ mapping: { ...mapping, [field]: e.target.value } })
                }
              >
                <option value="">Ignore</option>
                {grid.headers.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>
      <details>
        <summary className="cursor-pointer">
          Original fields · first 3 rows
        </summary>
        {grid.rows.slice(0, 3).map((row, i) => (
          <p className="break-all" key={i}>
            {grid.headers
              .map((h, j) => h + " = " + (row[j] ?? "").slice(0, 120))
              .join(" · ")}
          </p>
        ))}
      </details>
      <div>
        {records.length} valid · {records.filter((r) => !r.date).length} undated
        · {issues.length} excluded
      </div>
      {issues.length > 0 && (
        <details open className="text-amber-200 text-sm">
          <summary>Check excluded rows</summary>
          <ul className="max-h-32 overflow-auto">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </details>
      )}
      <Rows rows={records.slice(0, 5)} />
      {records.length > 5 && <small>Showing the first 5 valid records.</small>}
      {error && <div role="alert">{error}</div>}
      {duplicates > 0 ? (
        <>
          <div role="status">
            {duplicates} matching rows found. Keep repeated events or skip
            matches?
          </div>
          <Button onClick={() => save("keep")}>Keep all</Button>
          <Button variant="secondary" onClick={() => save("skip")}>
            Skip matches
          </Button>
        </>
      ) : (
        <Button disabled={!records.length} onClick={() => save("review")}>
          {busy ? "Checking…" : "Import " + records.length + " valid records"}
        </Button>
      )}
      <Button variant="secondary" onClick={() => finish("File skipped.")}>
        Skip file
      </Button>
    </fieldset>
  );
}
