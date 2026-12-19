"use client";
import { type ComponentProps, useSyncExternalStore } from "react";
import { isSection, type Section } from "./sections";

const key = "yearly.workspace";
const changed = "yearly:navigate";

function remembered(): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(id: string | null) {
  try {
    if (id) sessionStorage.setItem(key, id);
    else sessionStorage.removeItem(key);
  } catch {
    // History still carries the selection for the current tab.
  }
}
function selected(): string | null {
  return history.state?.yearlyWorkspace ?? remembered();
}

// Keep the workspace reference in the browser history entry, never in the URL.
export function navigate(
  section: Section | null,
  id = section ? selected() : null,
  replace = false,
) {
  const path = section && id ? "/" + section : "/";
  const state = { yearlyWorkspace: section ? id : null };
  if (
    replace ||
    (location.pathname === path && history.state?.yearlyWorkspace === id)
  )
    history.replaceState(state, "", path);
  else history.pushState(state, "", path);
  remember(state.yearlyWorkspace);
  window.dispatchEvent(new Event(changed));
}

export function restoreRoute() {
  const [legacy, part] = location.hash.slice(1).split("/");
  if (/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(legacy)) {
    navigate(isSection(part) ? part : "overview", legacy, true);
    return;
  }
  const path = location.pathname.slice(1);
  if (isSection(path)) {
    const id = selected();
    if (!id || !history.state?.yearlyWorkspace) navigate(path, id, true);
    else remember(id);
  }
}
function subscribe(notify: () => void) {
  const sync = () => {
    restoreRoute();
    notify();
  };
  window.addEventListener(changed, notify);
  window.addEventListener("popstate", sync);
  window.addEventListener("hashchange", sync);
  return () => {
    window.removeEventListener(changed, notify);
    window.removeEventListener("popstate", sync);
    window.removeEventListener("hashchange", sync);
  };
}
function snapshot() {
  return location.pathname === "/"
    ? "/"
    : location.pathname + "/" + (selected() ?? "");
}
export function useWorkspaceRoute() {
  const route = useSyncExternalStore(subscribe, snapshot, () => "/");
  const [, part, id] = route.split("/");
  return { id, section: isSection(part) ? part : undefined };
}

type Props = Omit<ComponentProps<"a">, "href"> & { section: Section | null };
export function WorkspaceLink({ section, ...props }: Props) {
  return (
    <a
      {...props}
      href={section ? "/" + section : "/"}
      onClick={(event) => {
        if (
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        navigate(section);
      }}
    />
  );
}
