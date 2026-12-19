export const kinds = [
  "Activity",
  "Calendar",
  "Expense",
  "Project",
  "Journal",
  "Retrospective",
  "Document",
] as const;
export type Kind = (typeof kinds)[number];
const aliases = {
  title: [
    "title",
    "subject",
    "task",
    "merchant",
    "activity",
    "name",
    "summary",
    "event",
    "project",
    "description",
    "text",
    "entry",
  ],
  date: [
    "date",
    "start date",
    "transaction date",
    "timestamp",
    "day",
    "completed at",
    "start",
  ],
  notes: [
    "notes",
    "description",
    "details",
    "content",
    "body",
    "text",
    "entry",
    "journal",
    "feedback",
  ],
  amount: ["amount", "value", "cost", "price", "debit", "expense"],
  currency: ["currency", "currency code"],
  category: ["category", "type", "label"],
  status: ["status", "state", "progress"],
  project: ["project", "project name"],
  duration: ["minutes", "duration", "duration minutes", "hours", "time spent"],
};
export const fields = Object.keys(aliases) as (keyof typeof aliases)[];
export type Mapping = Record<keyof typeof aliases, string>;
export type Settings = {
  mapping: Mapping;
  kind: Kind;
  order: "ISO" | "DMY" | "MDY";
  unit: "hours" | "minutes";
  currency: string;
};
export type Grid = {
  headers: string[];
  rows: string[][];
  locations?: string[];
};
export type Source = {
  id: string;
  workspaceId: string;
  name: string;
  digest: string;
  settings: Settings;
  count: number;
  createdAt: number;
  demo: boolean;
};
export type Entry = {
  id: string;
  workspaceId: string;
  sourceId: string;
  location: string;
  kind: Kind;
  date: string | null;
  title: string;
  notes: string;
  category: string;
  status: string;
  project: string;
  minutes: number | null;
  amountMinor: number | null;
  currency: string;
  fingerprint: string;
};
const clean = (s: string) => s.toLowerCase().replace(/[ _-]/g, "");
export function suggest(headers: string[], name: string): Settings {
  const mapping = {} as Mapping;
  for (const key of fields)
    mapping[key] =
      aliases[key]
        .map((alias) => headers.find((h) => clean(h) === clean(alias)))
        .find(Boolean) ?? "";
  if (mapping.title === mapping.notes) mapping.notes = "";
  const kind = mapping.amount
    ? "Expense"
    : /retro/i.test(name)
      ? "Retrospective"
      : /journal|diary/i.test(name)
        ? "Journal"
        : mapping.status || mapping.project
          ? "Project"
          : /calendar/i.test(name) ||
              headers.some((h) => clean(h) === "startdate")
            ? "Calendar"
            : mapping.date || mapping.duration
              ? "Activity"
              : "Document";
  return {
    mapping,
    kind,
    order: "ISO",
    unit: /hour/i.test(mapping.duration) ? "hours" : "minutes",
    currency: "",
  };
}
function parseDate(value: string, order: Settings["order"]) {
  if (!value) return null;
  const iso =
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(
      value,
    );
  const local = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(value);
  if (!iso && (!local || order === "ISO")) throw Error("Check date order");
  const [year, month, day] = iso
    ? iso.slice(1)
    : [
        local![3],
        local![order === "DMY" ? 2 : 1],
        local![order === "DMY" ? 1 : 2],
      ];
  const date = [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
  const time = Date.parse(date);
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== date
  )
    throw Error("Invalid date");
  return date;
}
const currencyCodes = new Set(Intl.supportedValuesOf("currency"));
const currencyDigits = new Map<string, number>();

function money(raw: string, currency: string) {
  if (!raw) return null;
  let digits = currencyDigits.get(currency);
  if (digits === undefined) {
    if (!currencyCodes.has(currency)) throw Error("Choose a currency code");
    digits = new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2;
    currencyDigits.set(currency, digits);
  }
  const number = raw.replace(/^[₹$€£]\s*/, "");
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(number))
    throw Error("Check amount format");
  const [whole, fraction = ""] = number.replaceAll(",", "").split(".");
  if (fraction.length > digits) throw Error("Too many decimal places");
  const minor = Number(whole + fraction.padEnd(digits, "0"));
  if (!Number.isSafeInteger(minor)) throw Error("Amount out of range");
  return minor;
}
export type Candidate = Omit<
  Entry,
  "id" | "workspaceId" | "sourceId" | "fingerprint"
>;
export function normalize(grid: Grid, settings: Settings, year: number) {
  const { kind, mapping } = settings;
  const indices = new Map(grid.headers.map((h, i) => [h, i]));
  const records: Candidate[] = [];
  const issues: string[] = [];
  grid.rows.forEach((row, i) => {
    const location = grid.locations?.[i] ?? "Row " + (i + 2);
    const get = (field: keyof Mapping) =>
      row[indices.get(mapping[field]) ?? -1]?.trim() ?? "";
    try {
      if (row.length !== grid.headers.length) throw Error("Wrong column count");
      const date = parseDate(get("date"), settings.order);
      if (date && Number(date.slice(0, 4)) !== year)
        throw Error("Outside workspace year");
      const title = get("title"),
        notes = get("notes");
      const currency = (get("currency") || settings.currency)
        .trim()
        .toUpperCase();
      const amountMinor = money(get("amount"), currency);
      if (kind === "Expense" && amountMinor === null)
        throw Error("Missing amount");
      const duration = get("duration");
      const minutes = duration
        ? Number(duration) * (settings.unit === "hours" ? 60 : 1)
        : null;
      if (
        minutes !== null &&
        (!/^\d+(?:\.\d+)?$/.test(duration) || !Number.isFinite(minutes))
      )
        throw Error("Invalid duration");
      if (
        !title &&
        !notes &&
        amountMinor === null &&
        !get("project") &&
        minutes === null
      )
        throw Error("Map a title or description");
      records.push({
        location,
        date,
        title,
        notes,
        kind,
        amountMinor,
        currency: amountMinor === null ? "" : currency,
        minutes,
        project: get("project"),
        status: get("status"),
        category: get("category"),
      });
    } catch (err) {
      issues.push(
        location +
          " · " +
          (err instanceof Error ? err.message : "Invalid record"),
      );
    }
  });
  return { records, issues };
}
