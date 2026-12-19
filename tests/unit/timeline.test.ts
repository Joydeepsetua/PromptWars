import { expect, it } from "vitest";
import {
  defaultTimelineIndex,
  months,
  type Series,
} from "@/features/analysis/engine";

function series(...values: (number | null)[]): Series {
  return {
    label: "Measure",
    unit: "count",
    points: values.map((value, i) => ({ month: months[i], value, rows: [] })),
  };
}
it("compares relative swings rather than raw magnitudes", () => {
  expect(
    defaultTimelineIndex([
      series(1, 9, 1),
      series(100000, 100100, 100000),
      series(1, 5, 1),
    ]),
  ).toBe(2);
});
it("distinguishes recorded zeroes from missing months", () => {
  expect(
    defaultTimelineIndex([
      series(10, 10, 10),
      series(1, null, 1),
      series(1, 0, 1),
    ]),
  ).toBe(2);
});
it("uses All records when other measures are flat or sparse", () => {
  expect(
    defaultTimelineIndex([
      series(1, 3),
      series(2, 2),
      series(null, 3),
      series(null, null),
    ]),
  ).toBe(0);
});
