import { currencyValue, months, type Analysis } from "../analysis/engine";
import type { Entry } from "../ingestion/model";

const fullMonths =
  "january february march april may june july august september october november december".split(
    " ",
  );
const skip = new Set(
  "a about all am an and any are as at be by can could data did do does document during entries file for from give got had have how i in is it list many me much my of on or our please records report show tell that the their them there these they this to total uploaded was were what when where which who why will with would year you your".split(
    " ",
  ),
);
const words = (s: string): string[] =>
  s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const amountPattern =
  /\b(expenses?|spent|spend|spending|costs?|amount|paid|purchases?|transactions?)\b/;
const timePattern = /\b(hours?|minutes?|time|duration|long)\b/;
const projectPattern = /\bprojects?\b/;
const followUp =
  /\b(that|those|these|them|it|then|more|also|same)\b|^(and|why|how about|what about)\b/;
const generic = new Set(
  "completed complete done finished delivered shipped task tasks projects project hours hour minutes minute time duration long expenses expense spent spend spending costs cost amount paid purchases transactions summary summarize summarise overview everything highlights patterns activity activities happened most least highest lowest biggest consumed logged record month months compare took total totals sum amount details based regarding happen get been done during info money across used worked working documents pdf txt csv json files logs log explain happened describe information related name called first last".split(
    " ",
  ),
);
const donePattern = /\b(completed|complete|done|finished|delivered|shipped)\b/;
function snippet(row: Entry, terms: string[]) {
  const prefix = [row.date, row.project, row.status, row.category]
    .filter(Boolean)
    .map((s) => s!.slice(0, 60))
    .join(" · ");
  const body = [row.title, row.notes]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ");
  const lower = body.toLowerCase();
  const offsets = terms.map((t) => lower.indexOf(t)).filter((n) => n >= 0);
  const start = offsets.length ? Math.max(0, offsets[0] - 105) : 0;
  return [
    prefix,
    row.minutes === null ? null : row.minutes + " min",
    row.amountMinor === null
      ? null
      : currencyValue(row.amountMinor, row.currency),
    (start ? "…" : "") +
      body.slice(start, start + 350) +
      (body.length > start + 350 ? "…" : ""),
  ]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 700);
}

// Entries are immutable within a snapshot. Let old snapshots be collected
// and avoid retaining a second full copy of large document text.
const searchText = new WeakMap<Entry, string>();
function searchableText(row: Entry) {
  const cached = searchText.get(row);
  if (cached !== undefined) return cached;
  const body = [
    row.title, row.notes, row.project, row.category,
    row.status, row.kind, row.date, row.currency,
  ].join(" ").toLowerCase();
  if (body.length <= 1024) searchText.set(row, body);
  return body;
}

export function lookup(
  a: Analysis,
  question: string,
  priorIds: string[] = [],
  requiredIds?: string[],
) {
  const q = question.toLowerCase().trim();
  const tokens = words(q);
  const selected = fullMonths.flatMap((name, i) =>
    tokens.includes(name) || tokens.includes(months[i].toLowerCase())
      ? [i + 1]
      : [],
  );
  const dates: string[] = q.match(/\b\d{4}-\d\d-\d\d\b/g) ?? [];
  const terms = [
    ...new Set(
      tokens.filter(
        (t) =>
          !skip.has(t) &&
          !generic.has(t) &&
          !fullMonths.some((m) => m === t || m.slice(0, 3) === t) &&
          !dates.some((d) => d.split("-").includes(t)),
      ),
    ),
  ].slice(0, 24);
  const time = timePattern.test(q);
  const spending = amountPattern.test(q) && !time;
  const projects = projectPattern.test(q);
  const completed =
    donePattern.test(q) && !/\b(incomplete|not|pending)\b/.test(q);
  const prior = new Set(priorIds);
  const follow = prior.size > 0 && followUp.test(q);
  const required = new Set(requiredIds);
  const hits: { row: Entry; score: number }[] = [];
  if (q)
    for (const row of a.entries) {
      if (required.size) {
        if (required.has(row.id)) hits.push({ row, score: 0 });
        continue;
      }
      if (
        row.date &&
        selected.length &&
        !selected.includes(Number(row.date.slice(5, 7)))
      )
        continue;
      if (row.date && dates.length && !dates.includes(row.date)) continue;
      if (spending && row.amountMinor === null && row.kind === "Expense")
        continue;
      if (
        completed &&
        row.status &&
        !/^(done|complete|completed|closed as completed|delivered|shipped|finished)$/i.test(
          row.status,
        )
      )
        continue;
      const body = terms.length || (!row.date && (selected.length || dates.length))
        ? searchableText(row)
        : "";
      if (
        !row.date &&
        selected.length &&
        !selected.some(
          (m) =>
            body.includes(fullMonths[m - 1]) ||
            body.includes(months[m - 1].toLowerCase()),
        )
      )
        continue;
      if (!row.date && dates.length && !dates.some((d) => body.includes(d)))
        continue;
      let matched = 0;
      for (const term of terms) if (body.includes(term)) matched++;
      const relevant =
        matched > 0 ||
        (!terms.length &&
          (!follow || prior.has(row.id) || selected.length > 0)) ||
        (follow && prior.has(row.id));
      if (!relevant) continue;
      const score =
        matched * 10 +
        (follow && prior.has(row.id) ? 20 : 0) +
        (spending && row.amountMinor !== null ? 4 : 0) +
        (time && row.minutes !== null ? 4 : 0) +
        (projects && row.project ? 2 : 0) +
        (completed && row.status ? 3 : 0);
      hits.push({ row, score });
    }
  hits.sort((a, b) => b.score - a.score);
  let rows = hits.map((h) => h.row);
  if (!required.size && completed && rows.some((r) => r.status))
    rows = rows.filter((r) => r.status);
  if (!required.size && spending && rows.some((r) => r.amountMinor !== null))
    rows = rows.filter((r) => r.amountMinor !== null);
  if (!required.size && time && rows.some((r) => r.minutes !== null))
    rows = rows.filter((r) => r.minutes !== null);
  if (!required.size && projects && rows.some((r) => r.project))
    rows = rows.filter((r) => r.project);
  if (
    !required.size &&
    spending &&
    /\b(largest|highest|biggest|most)\b/.test(q) &&
    new Set(rows.map((r) => r.currency)).size === 1
  )
    rows.sort((a, b) => (b.amountMinor ?? 0) - (a.amountMinor ?? 0));
  const facts: string[] = [];
  if (rows.length) {
    facts.push(
      rows.length +
        (rows.length === 1 ? " matching record" : " matching records"),
    );
    if (spending) {
      for (const total of netAmounts(rows))
        facts.push("Net " + total);
    }
    if (time) {
      const minutes = new Map<string, number>();
      for (const r of rows)
        if (r.minutes !== null) {
          const key = projects ? r.project || "Unassigned" : "Logged time";
          minutes.set(key, (minutes.get(key) ?? 0) + r.minutes);
        }
      for (const [name, n] of [...minutes]
        .sort((a, b) => a[1] - b[1])
        .reverse()
        .slice(0, 5))
        facts.push(name.slice(0, 60) + " · " + n + " min");
    }
  }
  const excerpts = rows.slice(0, 6).map((row) => snippet(row, terms));
  return { rows, excerpts, summary: facts.join(" • ").slice(0, 550) };
}

function netAmounts(rows: Entry[]) {
  const amounts = new Map<string, bigint>();
  for (const row of rows) {
    if (row.amountMinor === null) continue;
    amounts.set(
      row.currency,
      (amounts.get(row.currency) ?? BigInt(0)) + BigInt(row.amountMinor),
    );
  }
  return Array.from(amounts, ([code, value]) =>
    Number.isSafeInteger(Number(value))
      ? currencyValue(Number(value), code)
      : code + " (total exceeds the display limit)",
  );
}

export const spendingPrompt = "How much did I spend?";

export function spendingAnswer(data: Analysis, question: string) {
  const normalized = question.trim().toLowerCase().replace(/[?.!]$/, "").replace(/\s+/g, " ");
  const match = /^(?:how much did i (?:spend|pay)|total (?:expenses|spending)|how much have i spent)(?: in total)?(?: (?:on|for|in) (.+))?$/.exec(normalized);
  if (!match) return null;

  // Only exact categories, descriptions and calendar months are safe to total.
  const filter = match[1] ?? "";
  const parts = filter.split(" in ");
  const token = parts.at(-1);
  const month = fullMonths.findIndex((name) => token === name || token === name.slice(0, 3));
  const label = month < 0 ? filter : parts.slice(0, -1).join(" in ");
  const inScope = data.entries.filter((row) =>
    row.amountMinor !== null &&
    (month < 0 || (row.date && Number(row.date.slice(5, 7)) === month + 1)),
  );
  const categories = label ? inScope.filter((row) => row.category.trim().toLowerCase() === label) : [];
  const rows = !label ? inScope : categories.length ? categories :
    inScope.filter((row) => row.title.trim().toLowerCase() === label);
  if (label && !rows.length) return null;
  const scope = [
    categories.length ? "Category: " + categories[0].category : label ? "Description: " + rows[0].title : "",
    month >= 0 ? months[month] : "",
  ].filter(Boolean).join(" · ");
  const totals = netAmounts(rows);
  return {
    recordIds: rows.map((row) => row.id),
    result: {
      answer: rows.length
        ? (scope ? scope + "\n" : "") + "Net amount across " + rows.length +
          (rows.length === 1 ? " record" : " records") + ": " + totals.join(" · ")
        : month >= 0 ? "No dated amounts were found for " + months[month] + "."
        : "I couldn’t find any imported amounts. Check the amount and currency mappings.",
      months: [],
      insufficient: !rows.length,
      limitation: "Includes matching amounts with their original signs, including any refunds, income or transfers. Currencies are shown separately.",
      change: "",
    },
  };
}
