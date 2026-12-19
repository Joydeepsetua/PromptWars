export const sections = {
  overview: "Overview",
  chat: "Ask Yearly",
  import: "Import",
  planner: "Planner",
  story: "Story",
  privacy: "Privacy & settings",
} as const;

export type Section = keyof typeof sections;
export function isSection(value: string): value is Section {
  return Object.hasOwn(sections, value);
}
