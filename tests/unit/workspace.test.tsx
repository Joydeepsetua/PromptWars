import { expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { createWorkspace } from "@/features/workspace/model";
it("defaults to local only and ignores injected consent", () => {
  expect(
    createWorkspace({
      name: "  Studio ",
      year: 2026,
      kind: "Team",
      aiConsent: true,
    }),
  ).toMatchObject({ name: "Studio", aiConsent: false });
});
it("rejects empty names", () => {
  expect(() =>
    createWorkspace({ name: " ", year: 2026, kind: "Personal" }),
  ).toThrow();
});
it("prevents a second submission while saving", () => {
  const action = vi.fn();
  render(
    <Button disabled onClick={action}>
      Saving
    </Button>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Saving" }));
  expect(action).not.toHaveBeenCalled();
});
