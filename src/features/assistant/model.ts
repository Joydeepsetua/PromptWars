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
const original = z
  .object({
    text: statement,
    months: citations,
    fromRecords: z.literal(true).optional(),
  })
  .strict();
const matches = z
  .object({
    summary: z.string().min(1).max(550),
    excerpts: z.array(z.string().max(700)).min(1).max(6),
  })
  .strict();
export const chatRequest = z
  .object({
    consent: z.literal(true),
    question,
    matches: matches.optional(),
    observations: z
      .array(observation)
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
      (!v.observations.length && !v.matches) ||
      [...v.history, ...v.accepted].some((item) =>
        item.months.some((m) => !v.observations.some((o) => o.month === m)),
      ) ||
      (v.challenge &&
        ((!v.challenge.months.length && !v.challenge.fromRecords) ||
          (v.challenge.fromRecords && !v.matches) ||
          v.challenge.months.some(
            (m) => !v.observations.some((o) => o.month === m),
          )))
    )
      ctx.addIssue({ code: "custom", message: "Unknown evidence" });
  });
export type ChatInput = z.infer<typeof chatRequest>;

const reply = z
  .object({
    answer: statement,
    references: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    months: citations,
    limitation: statement,
    change: z.string().trim().max(400),
    insufficient: z.boolean(),
  })
  .strict();
export type Reply = z.infer<typeof reply>;
export class EvidenceError extends Error {
  constructor(readonly reason: "citation" | "revision" | "number") {
    super(reason);
  }
}

export function checkReply(input: ChatInput, value: unknown) {
  const result = reply.parse(value);
  if (
    (!result.insufficient &&
      !result.months.length &&
      !result.references?.length) ||
    result.references?.some(
      (n) => !input.matches || n > input.matches.excerpts.length,
    ) ||
    (input.challenge?.fromRecords && !result.references?.length) ||
    result.months.some((m) => !input.observations.some((o) => o.month === m))
  )
    throw new EvidenceError("citation");
  if (
    input.challenge &&
    (!result.change ||
      input.challenge.months.some((m) => !result.months.includes(m)))
  )
    throw new EvidenceError("revision");
  // Check numerals against the cited evidence, not the full request or the user’s question.
  const numbers = (text: string) =>
    (text.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(
      Number,
    );
  const allowed = new Set<number>();
  for (const o of input.observations) {
    if (!result.months.includes(o.month)) continue;
    for (const n of [o.records, o.completed, o.projectUpdates]) allowed.add(n);
    if (o.minutes !== null) {
      allowed.add(o.minutes);
      allowed.add(o.minutes / 60);
    }
  }
  for (const ref of result.references ?? []) {
    const text =
      ref === 0 ? input.matches?.summary : input.matches?.excerpts[ref - 1];
    for (const n of numbers(text ?? "")) allowed.add(n);
  }
  if (
    !result.insufficient &&
    numbers(result.answer).some((n) => !allowed.has(n))
  )
    throw new EvidenceError("number");
  return result;
}
export type Decision = "pending" | "accepted" | "rejected";
export const activityPrompt = "Which months had the most activity?";

export function activityAnswer(input: ChatInput): Reply | null {
  if (input.challenge || !/^(which|what) months? had the most activity[?.!]?$/i.test(input.question))
    return null;
  const peak = Math.max(...input.observations.map((o) => o.records));
  const months = input.observations.filter((o) => o.records === peak).map((o) => o.month);
  const format = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" });
  const names = new Intl.ListFormat("en").format(
    months.map((m) => format.format(Date.UTC(2000, m - 1, 1))),
  );
  const count = peak + (peak === 1 ? " record" : " records");
  return {
    answer: !months.length
      ? "I need dated records to compare monthly activity."
      : input.observations.length === 1
        ? names + " is the only month with dated records (" + count + ")."
        : months.length === 1
          ? names + " had the most activity with " + count + "."
          : names + " tied for the most activity with " + count + " each.",
    months,
    insufficient: !months.length,
    limitation: "Activity counts dated records. Months without records are excluded.",
    change: "",
  };
}

export type Turn = {
  calculatedLocally?: boolean;
  id: string;
  workspaceId: string;
  demo: boolean;
  sourceIds: string[];
  recordIds?: string[];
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
      .filter((t) => !t.original && !t.calculatedLocally)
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
