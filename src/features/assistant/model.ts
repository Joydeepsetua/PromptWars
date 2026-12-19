import { z } from "zod";
import { completed, type Analysis } from "../analysis/engine";

const month = z.number().int().min(1).max(12);
const citations = z
  .array(month)
  .max(12)
  .refine((ids) => new Set(ids).size === ids.length);
const count = z.number().int().nonnegative().max(10000000);
const observation = z
  .object({
    month,
    records: count.min(1),
    projectUpdates: count,
    completed: count,
    minutes: z.number().nonnegative().finite().nullable(),
  })
  .strict()
  .refine(
    (v) => v.completed <= v.projectUpdates && v.projectUpdates <= v.records,
  );
const question = z.string().trim().min(1).max(600);
const statement = z.string().trim().min(1).max(700);
const original = z.object({ text: statement, months: citations }).strict();
export const chatRequest = z
  .object({
    consent: z.literal(true),
    question,
    observations: z
      .array(observation)
      .min(1)
      .max(12)
      .refine((obs) => new Set(obs.map((o) => o.month)).size === obs.length),
    history: z
      .array(
        z.object({ question, months: citations, answer: statement }).strict(),
      )
      .max(3),
    accepted: z
      .array(
        z
          .object({
            userContext: question,
            months: citations,
            interpretation: statement,
          })
          .strict(),
      )
      .max(3),
    challenge: original.nullable(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      [...v.history, ...v.accepted].some((item) =>
        item.months.some((m) => !v.observations.some((o) => o.month === m)),
      ) ||
      (v.challenge &&
        (!v.challenge.months.length ||
          v.challenge.months.some(
            (m) => !v.observations.some((o) => o.month === m),
          )))
    )
      ctx.addIssue({ code: "custom", message: "Unknown evidence" });
  });
export type ChatInput = z.infer<typeof chatRequest>;
const prose = statement.regex(/^[^\d<>]*$/);
const reply = z
  .object({
    answer: prose,
    months: citations,
    limitation: prose,
    change: z
      .string()
      .trim()
      .max(400)
      .regex(/^[^\d<>]*$/),
    insufficient: z.boolean(),
  })
  .strict();
export type Reply = z.infer<typeof reply>;
export function checkReply(input: ChatInput, value: unknown) {
  const result = reply.parse(value);
  if (
    (!result.insufficient && !result.months.length) ||
    result.months.some((m) => !input.observations.some((o) => o.month === m))
  )
    throw Error("Missing or unknown citation");
  if (
    input.challenge &&
    (!result.change ||
      input.challenge.months.some((m) => !result.months.includes(m)))
  )
    throw Error("Missing revision evidence");
  return result;
}
export type Decision = "pending" | "accepted" | "rejected";
export type Turn = {
  id: string;
  workspaceId: string;
  demo: boolean;
  sourceIds: string[];
  createdAt: number;
  question: string;
  result: Reply;
  original: ChatInput["challenge"];
  decision: Decision | null;
};
export function buildInput(
  a: Analysis,
  turns: Turn[],
  text: string,
  challenge: ChatInput["challenge"],
): ChatInput {
  const observations = a.series[0].points.flatMap(({ rows, value }, i) => {
    if (value === null) return [];
    const minutes = rows
      .filter((r) => r.minutes !== null)
      .map((r) => r.minutes!);
    return [
      {
        month: i + 1,
        records: value,
        completed: rows.filter(completed).length,
        projectUpdates: rows.filter((r) => r.kind === "Project" && r.status)
          .length,
        minutes: minutes.length ? minutes.reduce((sum, n) => sum + n, 0) : null,
      },
    ];
  });
  const current = turns.filter(
    (t) =>
      t.sourceIds.length === a.names.size &&
      t.sourceIds.every((id) => a.names.has(id)),
  );
  return {
    consent: true,
    question: text.trim(),
    challenge,
    observations,
    history: current
      .filter((t) => !t.original)
      .slice(-3)
      .map((t) => ({
        question: t.question,
        months: t.result.months,
        answer: t.result.answer,
      })),
    accepted: current
      .filter((t) => t.decision === "accepted")
      .slice(-3)
      .map((t) => ({
        userContext: t.question,
        months: t.result.months,
        interpretation: t.result.answer,
      })),
  };
}
