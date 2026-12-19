import { it, expect, vi } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { Assistant } from "@/features/assistant/assistant";
import { conversations } from "@/lib/storage/workspaces";
import { analyse } from "@/features/analysis/engine";
import { suggest, normalize } from "@/features/ingestion/model";
import { jsonGrid } from "@/features/ingestion/parse";

vi.mock("@/lib/storage/workspaces", () => ({
  conversations: { list: vi.fn(), decide: vi.fn() },
}));
vi.mock("dexie", () => ({
  liveQuery: (read: () => unknown) => ({
    subscribe: ({ next }: { next: (turns: unknown) => void }) => {
      next(read());
      return { unsubscribe: () => {} };
    },
  }),
}));
it.each(["accepted", "rejected"] as const)(
  "keeps original evidence when a revision is %s",
  async (decision) => {
    const grid = jsonGrid(
      '[{"task":"Launch","date":"2025-08-05","status":"Done"}]',
    );
    const settings = suggest(grid.headers, "sample.json");
    const entries = normalize(grid, settings, 2025).records.map((r) => ({
      ...r,
      workspaceId: "w",
      sourceId: "s",
      id: "r",
      fingerprint: "f",
    }));
    const analysis = analyse(
      {
        entries,
        sources: [
          {
            workspaceId: "w",
            demo: true,
            id: "s",
            name: "sample.json",
            digest: "d",
            settings,
            count: 1,
            createdAt: 0,
          },
        ],
      },
      true,
    );
    const pending = {
      workspaceId: "w",
      sourceIds: ["s"],
      demo: true,
      createdAt: 0,
      id: "t",
      original: { text: "Activity was sparse.", months: [8] },
      result: {
        answer: "You reported a launch.",
        change: "Impact can differ from recorded activity.",
        limitation: "Impact is unverified.",
        months: [8],
        insufficient: false,
      },
      question: "I launched the project.",
      decision: "pending" as const,
    };
    vi.mocked(conversations.list).mockReturnValue([
      pending,
    ] as unknown as ReturnType<typeof conversations.list>);
    vi.mocked(conversations.decide).mockResolvedValue(undefined);
    const inspect = vi.fn();
    try {
      render(
        <Assistant
          analysis={analysis}
          inspect={inspect}
          target={null}
          onTarget={vi.fn()}
        />,
      );
      expect(screen.getByText(/Original · Activity was sparse/)).toBeTruthy();
      fireEvent.click(screen.getByText(/Aug ·/));
      expect(inspect).toHaveBeenCalledWith(
        expect.stringContaining("Aug"),
        entries,
      );
      fireEvent.click(
        screen.getByText(
          decision === "accepted" ? "Accept revision" : "Reject revision",
        ),
      );
      expect(conversations.decide).toHaveBeenCalledWith("t", decision);
      expect(entries[0].title).toBe("Launch");
    } finally {
      cleanup();
      vi.clearAllMocks();
    }
  },
);
