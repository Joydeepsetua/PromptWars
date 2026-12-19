import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { grounded, type ReflectionResult } from "@/lib/ai/contracts";
import { completed, months, type Analysis } from "./engine";
import type { Inspect } from "./dashboard";

export function Reflection({
  analysis,
  inspect,
  challenge,
}: {
  analysis: Analysis;
  inspect: Inspect;
  challenge: (target: { text: string; months: number[] }) => void;
}) {
  const [result, set] = useState<ReflectionResult>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const observations = analysis.series[0].points.flatMap((p, i) =>
    p.value === null
      ? []
      : [
          {
            month: i + 1,
            records: p.value,
            projectUpdates: p.rows.filter(
              (r) => r.kind === "Project" && !!r.status,
            ).length,
            completed: p.rows.filter(completed).length,
          },
        ],
  );
  const input = { consent: true as const, observations };
  async function send() {
    const controller = new AbortController();
    current.current = controller;
    wait(true);
    fail("");
    try {
      const response = await fetch("/api/ai/analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      if (response.status === 503) {
        fail(
          "Gemini isn’t configured on this server. Local analysis is still available.",
        );
        return;
      }
      if (response.status === 429) {
        fail("Request limit reached. Try again in a minute.");
        return;
      }
      if (!response.ok) throw Error();
      set(grounded(input, await response.json()));
    } catch {
      if (!controller.signal.aborted)
        fail("Couldn’t verify an AI response. Try again later.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel min-w-0 self-start">
      <Sparkles className="text-primary" />
      <h2>Explore an interpretation</h2>
      {result ? (
        <>
          <span className="eyebrow">AI hypothesis · Unconfirmed</span>
          <p>{result.hypothesis}</p>
          <strong>{result.question}</strong>
          <p>{result.limitation}</p>
          <div className="flex flex-wrap gap-2">
            {result.months.map((m) => (
              <Button
                key={m}
                variant="secondary"
                onClick={() =>
                  inspect(months[m - 1], analysis.series[0].points[m - 1].rows)
                }
              >
                Evidence · {months[m - 1]}
              </Button>
            ))}
          </div>
          <Button
            className="mt-4 mr-2"
            onClick={() =>
              challenge({ text: result.hypothesis, months: result.months })
            }
          >
            Challenge interpretation
          </Button>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => set(undefined)}
          >
            Dismiss
          </Button>
        </>
      ) : observations.length < 2 ? (
        <p>Import at least two months of dated records for a comparison.</p>
      ) : (
        <>
          <p>
            Gemini can suggest a possible pattern and a question to reflect on.
            Only monthly record counts, project status counts and completions go
            to Google through Yearly’s server.
          </p>
          <details>
            <summary className="cursor-pointer text-primary">
              Review exact request
            </summary>
            <pre className="overflow-auto text-xs my-4 max-h-60">
              {JSON.stringify(input, null, 2)}
            </pre>
          </details>
          <p className="text-sm">
            One request only. No notes, filenames or amounts. The answer clears
            when you leave the overview.
          </p>
          {error && <p role="alert">{error}</p>}
          {busy ? (
            <Button
              variant="secondary"
              onClick={() => current.current?.abort()}
            >
              Cancel analysis
            </Button>
          ) : (
            <Button onClick={send}>Send counts to Gemini</Button>
          )}
        </>
      )}
    </div>
  );
}
