import { GoogleGenAI } from "@google/genai";
import { type Context, grounded } from "./contracts";

const schema = {
  type: "object",
  properties: {
    months: {
      type: "array",
      items: { type: "integer" },
      minItems: 1,
      maxItems: 3,
    },
    hypothesis: { type: "string" },
    question: { type: "string" },
    limitation: { type: "string" },
  },
  required: ["months", "hypothesis", "question", "limitation"],
};
const instruction = `You are a careful year-in-review analyst. The input contains monthly counts of imported rows and project status rows. Completed is a subset of projectUpdates. Missing months are unknown. Select up to three observed months worth comparing. Return their integer IDs in months. Write a tentative interpretation in hypothesis, one open question for the reviewer in question and a relevant evidence caveat in limitation. Use qualitative English without digits, dates or month names in prose. Focus on logging patterns and how status mix affects interpretation. Never infer impact, productivity, hours, mood, causes or unobserved events. Never imply that repeated status rows represent distinct projects. If the counts are inconclusive, explain why and ask what additional information could clarify them.`;

export type Client = {
  models: {
    generateContent: (
      request: Parameters<GoogleGenAI["models"]["generateContent"]>[0],
    ) => Promise<{ text?: string }>;
  };
};
export function client(apiKey: string): Client {
  return new GoogleGenAI({ apiKey });
}
export async function generate(ai: Client, input: Context) {
  const result = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    contents: JSON.stringify(input.observations),
    config: {
      systemInstruction: instruction,
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      temperature: 0.2,
      maxOutputTokens: 1500,
      abortSignal: AbortSignal.timeout(25000),
    },
  });
  return grounded(input, JSON.parse(result.text ?? ""));
}
