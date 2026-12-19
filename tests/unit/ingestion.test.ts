import { expect, it } from "vitest";
import { normalize, suggest } from "@/features/ingestion/model";
import { jsonGrid, textGrid, validate } from "@/features/ingestion/parse";
it("maps expense aliases without losing precision", () => {
  const grid = jsonGrid(
    '[{"Transaction Date":"01/02/2025","Cost":"1,234.56","Currency":"INR","Merchant":"Cafe"}]',
  );
  const config = suggest(grid.headers, "spending.json");
  expect(normalize(grid, config, 2025).issues).toHaveLength(1);
  config.order = "DMY";
  expect(normalize(grid, config, 2025).records[0]).toMatchObject({
    date: "2025-02-01",
    title: "Cafe",
    amountMinor: 123456,
    currency: "INR",
    kind: "Expense",
  });
});
it("keeps undated text and excludes impossible dates and other years", () => {
  const grid = textGrid(
    "# 2025-02-29 Invalid\n2024-04-01 Earlier\n\nUndated note\n2025-03-01 Valid",
  );
  const result = normalize(grid, suggest(grid.headers, "journal.md"), 2025);
  expect(result.issues).toHaveLength(2);
  expect(result.records.map((r) => r.date)).toEqual([null, "2025-03-01"]);
});
it("protects against malformed inputs", () => {
  expect(() => jsonGrid('{"a":')).toThrow();
  expect(() => jsonGrid('[{"x":{"a":"nested"}}]')).toThrow();
  expect(() =>
    validate({ headers: ["Task", "task"], rows: [["a", "b"]] }),
  ).toThrow();
});
it("maps custom columns and units", () => {
  const grid = jsonGrid('{"events":[{"event":"Walk","length":1.5}]}');
  const config = suggest(grid.headers, "events.json");
  config.mapping.duration = "length";
  config.unit = "hours";
  expect(normalize(grid, config, 2026).records[0].minutes).toBe(90);
});
import { delimited } from "@/features/ingestion/csv";
it("parses quoted delimiters, escaped quotes and multiline content", () => {
  const grid = delimited('Date;Task\r\n2025-04-01;"Read ""This"";\nagain"');
  expect(grid.rows).toEqual([["2025-04-01", 'Read "This";\nagain']]);
  expect(() => delimited('Date,Name\n2025,"open')).toThrow();
});

it("preserves currency precision across repeated and invalid codes", () => {
  const grid = {
    headers: ["Amount", "Currency"],
    rows: [
      ["10", "JPY"], ["1.234", "KWD"], ["10.50", "INR"],
      ["12.1", "JPY"], ["5", "BAD"], ["5", "JPY"],
    ],
  };
  const { records, issues } = normalize(grid, suggest(grid.headers, "costs.csv"), 2026);
  expect(records.map((row) => row.amountMinor)).toEqual([10, 1234, 1050, 5]);
  expect(issues).toHaveLength(2);
});
