import { z } from "zod";
const topics = z.enum([
  "milestones",
  "shift",
  "blockers",
  "undated",
  "coverage",
  "finance",
]);
export const planInput = z
  .object({
    consent: z.literal(true),
    team: z.boolean(),
    topic: topics,
    observedMonths: z.number().int().min(0).max(12),
    evidenceCount: z.number().int().min(1).max(10000000),
    context: z.array(z.string().trim().min(1).max(600)).max(3),
  })
  .strict();
const line = z
  .string()
  .trim()
  .min(4)
  .max(240)
  .regex(/^[^<>]+$/);
export const planOutput = z
  .object({
    priority: line,
    outcome: line,
    habit: line,
    obstacle: line,
    milestones: z.array(line).length(12),
  })
  .strict();
