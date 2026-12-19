import { analyse, completed, type Dataset } from "../analysis/engine";
import type { Progress } from "../planning/model";

export const chapters = {
  summary: "The year in numbers",
  months: "Monthly highlights",
  milestones: "Completed work",
  challenges: "Obstacles",
  lesson: "A lesson to carry forward",
  next: "Next year",
  note: "Personal dedication",
};
export type Chapter = {
  key: string;
  title: string;
  headline: string;
  body: string;
};
export type Snapshot = { year: number; demo: boolean; pages: Chapter[] };
const intentions: Record<string, string> = {
  blockers: "Follow up on blocked work sooner.",
  milestones: "Document the impact of completed work.",
  undated: "Keep dated reflections.",
  coverage: "Connect activity with outcomes.",
  shift: "Record the reasons behind changes in workload.",
  finance: "Review transactions regularly.",
};
// Construct a new allowlisted snapshot. Never serialize the private dataset or custom goal text.
export function snapshot(
  data: Dataset,
  progress: Progress,
  year: number,
  demo: boolean,
): Snapshot {
  return buildStory(storyAnalysis(data, progress.workspaceId, progress.allowed, demo), progress, year);
}

export function storyAnalysis(
  data: Dataset,
  workspaceId: string,
  allowed: string[],
  demo: boolean,
) {
  const ids = new Set(allowed);
  const sources = data.sources.filter(
    (s) => s.workspaceId === workspaceId && s.demo === demo && ids.has(s.id),
  );
  const entries = sources.length
    ? data.entries.filter(
        (r) => r.workspaceId === workspaceId && ids.has(r.sourceId) &&
          r.kind !== "Expense" && r.amountMinor === null,
      )
    : [];
  return analyse({ sources, entries }, demo);
}

export function buildStory(
  a: ReturnType<typeof storyAnalysis>,
  progress: Progress,
  year: number,
): Snapshot {
  const { demo } = a;
  const pages: Chapter[] = [];
  const add = (key: keyof typeof chapters, headline: string, body: string) => {
    if (progress.sections.includes(key))
      pages.push({ key, title: chapters[key], headline, body });
  };
  if (!a.entries.length) return { year, demo, pages };
  add(
    "summary",
    a.entries.length + " records",
    a.coverage +
      " months with dated observations. " +
      (a.entries.length - a.dated.length) +
      " undated records were left out of monthly comparisons.",
  );
  const points = a.series[0].points.filter((p) => p.value !== null);
  if (points.length)
    add(
      "months",
      "The rhythm of the year",
      points
        .map((p) => p.month + "  /  " + p.value + " logged")
        .join("    •    "),
    );
  if (a.done.length) {
    const best = points
      .map((p) => ({ month: p.month, count: p.rows.filter(completed).length }))
      .sort((x, y) => y.count - x.count)[0];
    add(
      "milestones",
      a.done.length + " completion updates",
      best.month +
        " recorded " +
        best.count +
        " completed status updates. Multiple updates can refer to the same project.",
    );
  }
  const blocked = a.findings.find((f) => f.id === "blockers");
  if (blocked)
    add(
      "challenges",
      blocked.rows.length + " signs of friction",
      "These updates were marked delayed, blocked, stalled or on hold. The records may not show how each issue was resolved.",
    );
  if (a.projects.length)
    add(
      "lesson",
      "Look beyond volume",
      "Checking what was delivered alongside how often work was logged gives a fuller picture of the year.",
    );
  else if (a.coverage < 12)
    add(
      "lesson",
      "Leave room for gaps",
      "An undocumented month can still hold important work. A short monthly note could help preserve that context.",
    );
  else
    add(
      "lesson",
      "Add context to the counts",
      "Pair each monthly total with one example of an outcome worth remembering.",
    );
  const topics = progress.goals
    .filter(
      (g) => g.status === "accepted" && g.id !== "finance" && intentions[g.id],
    )
    .map((g) => intentions[g.id]);
  if (a.names.size === progress.sourceIds.length && topics.length)
    add("next", "Looking to " + (year + 1), topics.join(" "));
  if (progress.note.trim())
    add("note", "In my own words", progress.note.trim().slice(0, 320));
  return { year, demo, pages };
}
function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
export function html({ year, demo, pages }: Snapshot) {
  const cards = pages
    .map(
      (p, i) =>
        `<section><small>YEARLY · ${year} ${demo ? "· SAMPLE DATA" : ""} · ${i + 1} / ${pages.length}</small><h2>${escape(p.title)}</h2><h1>${escape(p.headline)}</h1><p>${escape(p.body)}</p></section>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Yearly · ${year}</title><style>body{margin:0;font:18px/1.6 system-ui;background:#101220;color:#f9f7ff}section{box-sizing:border-box;min-height:100svh;display:flex;flex-direction:column;justify-content:center;padding:10vw;overflow-wrap:anywhere;background:radial-gradient(circle at 95% 0,#422a6c,transparent 54%);break-after:page}section:nth-child(even){background:radial-gradient(circle at 5% 90%,#194354,transparent 60%)}small{letter-spacing:.15em;color:#bcbbff}h2{font-weight:400}h1{font-size:clamp(2rem,6vw,6rem);line-height:1.05;letter-spacing:-.04em;margin:0}p{max-width:55ch;color:#cdd2ed;white-space:pre-wrap}@media print{section{min-height:0;background:white!important}body,small,p{color:black}}</style></head><body>${cards}</body></html>`;
}
