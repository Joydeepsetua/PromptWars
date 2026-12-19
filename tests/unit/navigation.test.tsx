import { expect, it, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { WorkspaceView } from "@/features/workspace/workspace-view";
import { createWorkspace } from "@/features/workspace/model";
vi.mock("@/features/analysis/dashboard", () => ({
  Dashboard: ({ section }: { section?: string }) => (
    <div>{section === "chat" ? "Chat view" : "Summary view"}</div>
  ),
}));
vi.mock("@/features/ingestion/import-panel", () => ({
  ImportPanel: () => <div>Upload files</div>,
}));
it("keeps the uploader exclusively in Import and exposes chat as its own workspace destination", () => {
  const active = createWorkspace({ name: "Studio", kind: "Team", year: 2025 });
  const { rerender } = render(<WorkspaceView active={active} />);
  try {
    expect(screen.getByText("Summary view")).toBeTruthy();
    expect(screen.queryByText("Upload files")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Ask Yearly" }).getAttribute("href"),
    ).toBe("/chat");
    rerender(<WorkspaceView active={active} section="import" />);
    expect(screen.getByText("Upload files")).toBeTruthy();
    expect(screen.queryByText("Summary view")).toBeNull();
    rerender(<WorkspaceView active={active} section="chat" />);
    expect(screen.getByText("Chat view")).toBeTruthy();
    expect(screen.queryByText("Upload files")).toBeNull();
  } finally {
    cleanup();
  }
});
