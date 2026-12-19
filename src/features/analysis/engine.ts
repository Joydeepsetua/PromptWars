import type { Entry, Source } from "../ingestion/model";

export const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
  " ",
);
export type Dataset = { entries: Entry[]; sources: Source[] };
export type Point = { month: string; rows: Entry[]; value: number | null };
export type Series = { label: string; unit: string; points: Point[] };

// Compare movement as a fraction of each chart's vertical scale, so currency
// amounts don't automatically outrank hours or counts. Series 0 is All records.
export function defaultTimelineIndex(series: Series[]) {
  let best = 0;
  let bestScore = 0;
  for (let i = 1; i < series.length; i++) {
    const values = series[i].points
      .map((p) => p.value)
      .filter((v) => v !== null);
    const scale = Math.max(0, ...values) - Math.min(0, ...values);
    if (!scale || values.length < 2) continue;
    let score = 0;
    for (let j = 1; j < values.length; j++) {
      score += Math.abs(values[j] - values[j - 1]) / scale;
    }
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

export type Finding = {
  id: string;
  title: string;
  limit: string;
  rows: Entry[];
  strength: "Direct" | "Limited coverage";
};
export const completed = (r: Entry) =>
  r.kind === "Project" &&
  /^(done|complete|completed|closed as completed|delivered|shipped|finished)$/i.test(
    r.status.trim(),
  );
const blocked = (r: Entry) =>
  /^(blocked|stalled|on hold|delayed)$/i.test(r.status.trim());
const timed = (r: Entry) => r.minutes !== null;
function monthly(rows: Entry[]) {
  const groups: Entry[][] = months.map(() => []);
  for (const row of rows)
    if (row.date) groups[Number(row.date.slice(5, 7)) - 1].push(row);
  return groups;
}
export function currencyValue(minor: number, code: string) {
  const fmt = new Intl.NumberFormat("en", {
    style: "currency",
    currency: code,
    currencyDisplay: "code",
  });
  return fmt.format(
    minor / 10 ** (fmt.resolvedOptions().maximumFractionDigits ?? 2),
  );
}
export function display(value: number, unit: string) {
  if (unit === "hours") return Number(value.toFixed(2)) + " h";
  return unit === "count"
    ? value.toLocaleString("en")
    : currencyValue(value, unit);
}
function total(rows: Entry[], unit: string) {
  if (unit === "count") return rows.length;
  if (unit === "hours") {
    const hours = rows.reduce((sum, row) => sum + (row.minutes ?? 0) / 60, 0);
    return Number.isFinite(hours) ? hours : null;
  }
  const amount = rows.reduce(
    (sum, row) => sum + BigInt(row.amountMinor ?? 0),
    BigInt(0),
  );
  return Number.isSafeInteger(Number(amount)) ? Number(amount) : null;
}

export function analyse(data: Dataset, demo: boolean) {
  const sources = data.sources.filter((s) => s.demo === demo);
  const names = new Map(sources.map((s) => [s.id, s.name]));
  const entries = data.entries.filter((e) => names.has(e.sourceId));
  const dated = entries.filter((r) => r.date !== null);
  const undated = entries.filter((r) => !r.date);
  const groups = monthly(dated);
  const coverage = groups.filter((g) => g.length).length;
  const findings: Finding[] = [];
  const series: Series[] = [];
  function add(label: string, unit: string, buckets: Entry[][], evidence = buckets) {
    const points = buckets.map((rows, i) => ({
      month: months[i],
      rows: rows.length ? rows : evidence[i],
      value: evidence[i].length ? total(rows, unit) : null,
    }));
    series.push({ label, unit, points });
    return points;
  }
  const activity = add("All records", "count", groups);
  const projects = dated.filter((row) => row.kind === "Project" && row.status);
  const done = projects.filter(completed);
  const durations = dated.filter(timed);
  if (projects.length)
    add("Completed items", "count", monthly(done), monthly(projects));
  if (durations.length) add("Logged hours", "hours", monthly(durations));

  // Each financial row belongs to one currency and one calendar month.
  const byCurrency = new Map<string, Entry[][]>();
  groups.forEach((group, month) => {
    for (const row of group) {
      if (row.amountMinor === null) continue;
      let buckets = byCurrency.get(row.currency);
      if (!buckets) {
        buckets = months.map(() => []);
        byCurrency.set(row.currency, buckets);
      }
      buckets[month].push(row);
    }
  });
  for (const code of Array.from(byCurrency.keys()).sort()) {
    const points = add("Net amount · " + code, code, byCurrency.get(code)!);
    const observed = points.filter((p) => p.value !== null);
    const first = observed[0],
      last = observed.at(-1)!;
    if (first !== last && first.value !== last.value)
      findings.push({
        id: "amount-" + code,
        title:
          code +
          " net changed from " +
          display(first.value!, code) +
          " in " +
          first.month +
          " to " +
          display(last.value!, code) +
          " in " +
          last.month +
          ".",
        rows: [...first.rows, ...last.rows],
        strength: "Direct",
        limit:
          "Signed amounts as imported. Refunds, transfers and income may be included.",
      });
  }
  const observed = activity.filter((p) => p.value !== null);
  if (coverage >= 2) {
    const counts = observed.map((p) => p.rows.length);
    const max = Math.max(...counts),
      min = Math.min(...counts);
    if (max > min)
      for (const [id, n] of [
        ["highest", max],
        ["lowest", min],
      ] as const) {
        const matches = observed.filter((p) => p.rows.length === n);
        findings.push({
          id,
          title:
            matches.map((p) => p.month).join(", ") +
            " · " +
            id +
            " recorded volume (" +
            n +
            " per month)",
          rows: dated,
          strength: coverage < 6 ? "Limited coverage" : "Direct",
          limit:
            "Compared across " +
            coverage +
            " observed months. Logging frequency and source mix can change. Volume alone cannot establish productivity.",
        });
      }
    const changes = activity
      .slice(1)
      .flatMap((after, i) => {
        const before = activity[i];
        return before.value !== null &&
          after.value !== null &&
          before.value !== after.value
          ? [{ before, after, delta: after.value - before.value }]
          : [];
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const change = changes[0];
    if (change) {
      const { before, after, delta } = change;
      findings.push({
        id: "shift",
        title:
          before.month +
          " to " +
          after.month +
          " · " +
          Math.abs(delta) +
          (delta > 0 ? " more" : " fewer") +
          " records",
        rows: [...before.rows, ...after.rows],
        strength: "Direct",
        limit:
          "Largest absolute change between adjacent recorded months. The cause is unknown.",
      });
    }
  }
  if (done.length)
    findings.push({
      id: "milestones",
      title:
        done.length +
        " of " +
        projects.length +
        " dated project rows marked complete",
      rows: projects,
      strength: "Direct",
      limit:
        "Counts status entries. Repeated updates may refer to the same project.",
    });
  const blockers = dated.filter(blocked);
  if (blockers.length)
    findings.push({
      id: "blockers",
      title:
        blockers.length +
        " entries marked blocked, delayed, stalled or on hold",
      rows: blockers,
      strength: "Direct",
      limit:
        "Only explicit status labels count. A later update may have resolved the issue.",
    });
  const repeated = new Map<string, Entry[]>();
  for (const r of dated) {
    const key = r.category.trim().toLowerCase();
    if (!key) continue;
    if (!repeated.has(key)) repeated.set(key, []);
    repeated.get(key)!.push(r);
  }
  const frequent = Array.from(repeated.values())
    .filter((g) => new Set(g.map((r) => r.date!.slice(0, 7))).size >= 3)
    .sort((a, b) => b.length - a.length)[0];
  if (frequent)
    findings.push({
      id: "recurring",
      title: frequent[0].category + " appeared across at least three months",
      rows: frequent,
      strength: "Direct",
      limit:
        "Based on matching category labels. Similar labels may have different meanings.",
    });
  const overlaps = groups.filter((group) => {
    const completions = new Set(
      group.filter(completed).map((row) => row.sourceId),
    );
    return (
      completions.size > 0 &&
      group.some(
        (r) =>
          timed(r) && (completions.size > 1 || !completions.has(r.sourceId)),
      )
    );
  });
  if (overlaps.length)
    findings.push({
      id: "overlap",
      title:
        overlaps.length +
        " months contain both completed items and time logs from separate sources",
      rows: overlaps.flat().filter((r) => completed(r) || timed(r)),
      strength: "Direct",
      limit:
        "Shared dates do not prove that the recorded time went toward those projects.",
    });
  if (undated.length)
    findings.push({
      id: "undated",
      title: undated.length + " records have no date",
      rows: undated,
      strength: "Limited coverage",
      limit:
        "Excluded from all time comparisons. Check the date mapping or add dates before reimporting.",
    });
  return {
    names,
    entries,
    dated,
    coverage,
    series,
    findings,
    done,
    projects,
    durations,
    hours: total(durations, "hours"),
    demo,
  };
}
export type Analysis = ReturnType<typeof analyse>;
