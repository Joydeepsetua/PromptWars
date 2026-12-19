import { z } from "zod";
export const draft = z.object({
  name: z.string().trim().min(1).max(80),
  year: z.number().int().min(1900).max(2100),
  kind: z.enum(["Personal", "Team"]),
});
export const workspace = draft.extend({
  id: z.string().uuid(),
  createdAt: z.number().int(),
  locale: z.string(),
  timezone: z.string(),
  aiConsent: z.literal(false),
});
export type Workspace = z.infer<typeof workspace>;
export function createWorkspace(input: unknown): Workspace {
  const { locale, timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return workspace.parse({
    ...draft.parse(input),
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    locale,
    timezone: timeZone,
    aiConsent: false,
  });
}
