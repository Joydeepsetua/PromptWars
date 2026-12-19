import { z } from "zod";
const count = z.number().int().min(0).max(10000000);
export const context = z
  .object({
    consent: z.literal(true),
    observations: z
      .array(
        z
          .object({
            month: z.number().int().min(1).max(12),
            records: count.min(1),
            projectUpdates: count,
            completed: count,
          })
          .strict()
          .refine(
            (o) =>
              o.completed <= o.projectUpdates && o.projectUpdates <= o.records,
          ),
      )
      .min(2)
      .max(12),
  })
  .strict()
  .refine(
    (c) =>
      new Set(c.observations.map((o) => o.month)).size ===
      c.observations.length,
  );
export type Context = z.infer<typeof context>;
const sentence = z
  .string()
  .trim()
  .min(8)
  .max(350)
  .regex(/^[^0-9<>]*$/);
export const reflection = z
  .object({
    months: z.array(z.number().int().min(1).max(12)).min(1).max(3),
    hypothesis: sentence,
    question: sentence,
    limitation: sentence,
  })
  .strict();
export type ReflectionResult = z.infer<typeof reflection>;
export function grounded(input: Context, answer: unknown) {
  const parsed = reflection.parse(answer);
  const ids = new Set(parsed.months);
  if (
    ids.size !== parsed.months.length ||
    parsed.months.some((m) => !input.observations.some((o) => o.month === m))
  )
    throw Error("Unsupported reference");
  return parsed;
}
