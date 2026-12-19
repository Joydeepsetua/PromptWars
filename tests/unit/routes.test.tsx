import { afterEach, it, expect } from "vitest";
import { renderHook, act, waitFor, cleanup } from "@testing-library/react";
import {
  navigate,
  restoreRoute,
  useWorkspaceRoute,
} from "@/features/workspace/navigation";
import { sections, type Section } from "@/features/workspace/sections";

const one = "cd4d6f41-2f5a-4127-8a49-7b53520d27c7";
const two = "ec4d6f41-2f5a-4127-8a49-7b53520d27c6";
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  sessionStorage.clear();
});
it("keeps every public path independent of the active workspace", () => {
  const { result } = renderHook(useWorkspaceRoute);
  for (const section of Object.keys(sections) as Section[]) {
    act(() => navigate(section, one));
    expect(location.pathname + location.hash + location.search).toBe(
      "/" + section,
    );
    expect(result.current).toEqual({ section, id: one });
  }
});
it("uses session storage for a clean reload and clears the selection on exit", () => {
  navigate("overview", one);
  history.replaceState(null, "", "/planner");
  restoreRoute();
  expect(history.state.yearlyWorkspace).toBe(one);
  navigate(null, null, true);
  history.replaceState(null, "", "/planner");
  restoreRoute();
  expect(location.pathname).toBe("/");
});
it("rewrites bookmarks for the old workspace and chat links", () => {
  history.replaceState(null, "", "/#" + one + "/chat");
  restoreRoute();
  expect(location.hash).toBe("");
  expect(location.pathname).toBe("/chat");
  expect(history.state.yearlyWorkspace).toBe(one);
  history.replaceState(null, "", "/#" + two);
  restoreRoute();
  expect(location.hash).toBe("");
  expect(location.pathname).toBe("/overview");
  expect(history.state.yearlyWorkspace).toBe(two);
});
it("restores the right workspace when going back and forward", async () => {
  const { result } = renderHook(useWorkspaceRoute);
  act(() => {
    navigate("chat", one);
    navigate(null);
    navigate("overview", two);
  });
  expect(result.current.id).toBe(two);
  history.go(-2);
  await waitFor(() =>
    expect(result.current).toEqual({ section: "chat", id: one }),
  );
  history.go(2);
  await waitFor(() =>
    expect(result.current).toEqual({ section: "overview", id: two }),
  );
});
