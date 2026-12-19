import type { Grid } from "./model";
export function validate(grid: Grid) {
  const { headers, rows } = grid;
  if (!rows.length || !headers.length) throw Error("No records found.");
  if (
    headers.length > 100 ||
    rows.length > 10000 ||
    headers.length * rows.length > 250000
  )
    throw Error("Split this file into smaller tables.");
  if (
    headers.some((h) => !h.trim() || h.length > 150) ||
    new Set(headers.map((h) => h.trim().toLowerCase())).size !== headers.length
  )
    throw Error("Use unique, non-empty headings of up to 150 characters.");
  if (rows.some((row) => row.some((s) => s.length > 50000 || s.includes("\0"))))
    throw Error("A field is binary or longer than 50,000 characters.");
  return grid;
}
export function jsonGrid(text: string): Grid {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error("Invalid JSON syntax.");
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const lists = Object.values(value).filter(Array.isArray);
    if (lists.length === 1) value = lists[0];
  }
  const items = Array.isArray(value) ? value : [value];
  const columns = new Set<string>();
  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      Object.values(item).some((v) => v !== null && typeof v === "object")
    )
      throw Error("Use an object or a list of flat JSON objects.");
    Object.keys(item).forEach((k) => columns.add(k));
    if (
      columns.size > 100 ||
      items.length > 10000 ||
      columns.size * items.length > 250000
    )
      throw Error("Split this JSON file into smaller tables.");
  }
  const headers = [...columns];
  return validate({
    headers,
    rows: items.map((item) =>
      headers.map((h) => (Object.hasOwn(item, h) ? String(item[h] ?? "") : "")),
    ),
    locations: items.map((_, i) => "Item " + (i + 1)),
  });
}
export function textGrid(text: string): Grid {
  const rows: string[][] = [],
    locations: string[] = [];
  let paragraph: string[] = [];
  let start = 1;
  const flush = () => {
    if (!paragraph.length) return;
    const content = paragraph.join("\n");
    const date = content.match(/^#*\s*(\d{4}-\d\d-\d\d)\b/)?.[1] ?? "";
    rows.push([date, content]);
    locations.push("Line " + start);
    paragraph = [];
  };
  text.split(/\r\n?|\n/).forEach((line, i) => {
    if (!line.trim() || /^#*\s*\d{4}-\d\d-\d\d\b/.test(line)) flush();
    if (line.trim()) {
      if (!paragraph.length) start = i + 1;
      paragraph.push(line);
    }
  });
  flush();
  return validate({ headers: ["Date", "Text"], rows, locations });
}
export async function hash(data: ArrayBuffer | string) {
  const input =
    typeof data === "string" ? new TextEncoder().encode(data) : data;
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", input)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
