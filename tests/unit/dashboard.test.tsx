import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Results } from "@/features/analysis/dashboard";
import { sampleProjects } from "@/features/ingestion/sample";
import { jsonGrid } from "@/features/ingestion/parse";
import { normalize, suggest } from "@/features/ingestion/model";
it("compares volume and completions, reveals evidence, and sends counts only on consent", async () => {
  const grid = jsonGrid(JSON.stringify(sampleProjects(2025)));
  const settings = suggest(grid.headers, "projects.json");
  const entries = normalize(grid, settings, 2025).records.map((row, i) => ({
    ...row,
    id: String(i),
    sourceId: "a",
    workspaceId: "local",
    fingerprint: String(i),
  }));
  const source = {
    id: "a",
    workspaceId: "local",
    name: "private.json",
    demo: true,
    count: entries.length,
    digest: "x",
    createdAt: 1,
    settings,
  };
  const request = vi.fn().mockResolvedValue({ status: 503 });
  vi.stubGlobal("fetch", request);
  const modal = vi.fn();
  const previous = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = modal;
  try {
    render(<Results data={{ sources: [source], entries }} />);
    const measure = screen.getByLabelText(
      "Timeline measure",
    ) as HTMLSelectElement;
    expect(measure.selectedOptions[0].textContent).toBe("Completed items");
    fireEvent.change(measure, { target: { value: "0" } });
    expect(screen.getByLabelText("Jul · 4")).toBeTruthy();
    expect(
      screen.getByLabelText("Sep · No data").hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Timeline measure"), {
      target: { value: "1" },
    });
    expect(screen.getByLabelText("Jul · 1")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Aug · 2"));
    expect(modal).toHaveBeenCalled();
    expect(screen.getByText(/private.json.*2025-08-09/)).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    expect(screen.getByText("Open chat").getAttribute("href")).toBe("/chat");
    const more = screen.getByRole("button", { name: /See all .* highlights/ });
    fireEvent.click(more);
    expect(screen.getByText("Show fewer")).toBeTruthy();
    fireEvent.click(screen.getByText("Get an AI reflection"));
    fireEvent.click(screen.getByText("Send counts to Gemini"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(request.mock.calls[0][1].body).not.toMatch(
      /private|Garden|2025|Operations/,
    );
  } finally {
    vi.unstubAllGlobals();
    HTMLDialogElement.prototype.showModal = previous;
  }
});
