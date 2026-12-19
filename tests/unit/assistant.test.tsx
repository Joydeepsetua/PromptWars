import { it, expect, vi } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { Assistant } from "@/features/assistant/assistant";
import { conversations } from "@/lib/storage/workspaces";
import { analyse } from "@/features/analysis/engine";
import { suggest, normalize } from "@/features/ingestion/model";
import { jsonGrid } from "@/features/ingestion/parse";

vi.mock("@/lib/storage/workspaces", () => ({
  conversations: { list: vi.fn(), decide: vi.fn(), append: vi.fn() },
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

it("answers an undated upload only after approving a matched excerpt", async () => {
  const grid = jsonGrid(
    '[{"Text":"Atlas launched in Delhi on 17 June."},{"Text":"Private unrelated note"}]',
  );
  const settings = suggest(grid.headers, "document.json");
  const entries = normalize(grid, settings, 2025).records.map((r, i) => ({
    ...r,
    workspaceId: "w",
    sourceId: "s",
    id: String(i),
    fingerprint: "f",
  }));
  const analysis = analyse(
    {
      entries,
      sources: [
        {
          workspaceId: "w",
          demo: false,
          id: "s",
          name: "secret.txt",
          settings,
          count: 2,
          digest: "d",
          createdAt: 1,
        },
      ],
    },
    false,
  );
  vi.mocked(conversations.list).mockReturnValue(
    [] as unknown as ReturnType<typeof conversations.list>,
  );
  const fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      months: [],
      references: [1],
      answer: "Atlas launched in Delhi on 17 June.",
      limitation: "Year unknown.",
      change: "",
      insufficient: false,
    }),
  });
  vi.stubGlobal("fetch", fetch);
  try {
    render(
      <Assistant
        analysis={analysis}
        inspect={vi.fn()}
        target={null}
        onTarget={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Your question"), {
      target: { value: "When did Atlas launch?" },
    });
    const send = screen.getByRole("button", {
      name: "Send question to Gemini",
    }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText(/Include the summary/));
    fireEvent.keyDown(screen.getByLabelText("Your question"), {
      key: "Enter",
      shiftKey: true,
    });
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByLabelText("Your question"), { key: "Enter" });
    const body = fetch.mock.calls[0][1].body;
    expect(body).toContain("17 June");
    expect(body).not.toMatch(/secret.txt|unrelated/);
    await screen.findByRole("button", { name: "Send question to Gemini" });
    expect(conversations.append).toHaveBeenCalledWith(
      expect.objectContaining({ recordIds: ["0"] }),
    );
  } finally {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  }
});
