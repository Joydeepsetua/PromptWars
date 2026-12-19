import { GoogleGenAI } from "@google/genai";
const apiKey = process.env.GEMINI_API_KEY?.trim();
if (!apiKey) {
  console.error("Missing GEMINI_API_KEY");
  process.exit(1);
}
try {
  const sdk = new GoogleGenAI({ apiKey });
  const result = await sdk.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    contents:
      "Synthetic data. January has three updates, February has five. Return the month number with more updates.",
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: "object",
        properties: { month: { type: "integer" } },
        required: ["month"],
      },
      abortSignal: AbortSignal.timeout(25000),
    },
  });
  if (JSON.parse(result.text).month !== 2) throw Error();
  console.log("Gemini returned the expected structured response.");
} catch (error) {
  const status = Number.isInteger(error.status)
    ? error.status
    : "no HTTP status";
  console.error(
    error.cause?.code === "ENOTFOUND"
      ? "Cannot resolve the Gemini host."
      : "Gemini check failed (" +
          status +
          "). Check connectivity, credentials, model access and quota.",
  );
  process.exitCode = 1;
}
