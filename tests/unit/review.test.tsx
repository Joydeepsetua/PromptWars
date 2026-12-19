import { expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Review } from "@/features/ingestion/review";
import { createWorkspace } from "@/features/workspace/model";
import { imports } from "@/lib/storage/workspaces";
import { delimited } from "@/features/ingestion/csv";
it("reviews matching rows before saving and excludes out-of-year records", async () => {
  const save = vi
    .spyOn(imports, "save")
    .mockResolvedValueOnce({ duplicates: 1, saved: 0 })
    .mockResolvedValueOnce({ duplicates: 1, saved: 1 });
  const finish = vi.fn();
  render(
    <Review
      data={{
        grid: delimited(
          "Task,Date\nBuild,2025-05-01\nBuild,2025-05-01\nLaunch,2026-01-01",
        ),
        digest: "test",
      }}
      file={new File([], "events.csv")}
      workspace={createWorkspace({ name: "Test", year: 2025, kind: "Team" })}
      demo={false}
      finish={finish}
    />,
  );
  expect(screen.getByText(/Outside workspace year/)).toBeTruthy();
  fireEvent.click(screen.getByText("Import 2 valid records"));
  fireEvent.click(await screen.findByText("Skip matches"));
  await waitFor(() => expect(finish).toHaveBeenCalledOnce());
  expect(save.mock.calls.map((c) => c[2])).toEqual(["review", "skip"]);
  expect(save.mock.calls[0][1]).toHaveLength(2);
  save.mockRestore();
});
