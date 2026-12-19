import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { Button } from "@/components/ui/button";
import { conversations } from "@/lib/storage/workspaces";
import { months, type Analysis } from "../analysis/engine";
import type { Inspect } from "../analysis/dashboard";
import {
  buildInput,
  chatRequest,
  checkReply,
  type ChatInput,
  type Turn,
} from "./model";

type Challenge = ChatInput["challenge"];
export function Assistant({
  analysis,
  inspect,
  target,
  onTarget,
}: {
  analysis: Analysis;
  inspect: Inspect;
  target: Challenge;
  onTarget: (value: Challenge) => void;
}) {
  const workspaceId = analysis.entries[0].workspaceId;
  const demo = analysis.demo;
  const [turns, setTurns] = useState<Turn[]>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const controller = useRef<AbortController | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const sub = liveQuery(() =>
      conversations.list(workspaceId, demo),
    ).subscribe({
      next: setTurns,
      error: () =>
        fail(
          "Could not read chat history. Check browser storage and reopen the assistant.",
        ),
    });
    return () => {
      sub.unsubscribe();
      controller.current?.abort();
    };
  }, [workspaceId, demo]);
  useEffect(() => {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [turns]);
  const loaded = turns !== undefined;
  useEffect(() => {
    field.current?.focus();
  }, [target, loaded]);
  const input = buildInput(analysis, turns ?? [], text, target);
  async function store(operation: () => Promise<unknown>) {
    try {
      await operation();
      fail("");
    } catch {
      fail("Could not update the local conversation. Reopen it and try again.");
    }
  }
  async function send() {
    const parsed = chatRequest.safeParse(input);
    if (!parsed.success) {
      fail("Check the question and evidence before sending.");
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    fail("");
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
        signal: abort.signal,
      });
      if (!res.ok) {
        fail(
          res.status === 429
            ? "Request limit reached. Retry in a minute."
            : res.status === 503
              ? "Gemini is unavailable on this server."
              : "Gemini could not return a verified answer. Try again.",
        );
        return;
      }
      const result = checkReply(parsed.data, await res.json());
      if (abort.signal.aborted) return;
      await conversations.append({
        workspaceId,
        demo,
        sourceIds: Array.from(analysis.names.keys()),
        question: parsed.data.question,
        result,
        original: target,
        decision: target ? "pending" : null,
      });
      setText("");
      onTarget(null);
    } catch {
      if (!abort.signal.aborted)
        fail(
          "No verified answer was saved. Check your connection or browser storage and retry.",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel min-w-0" aria-label="Ask Yearly">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Ask Yearly</h2>
        {!!turns?.length && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              if (
                confirm("Delete this conversation, including all revisions?")
              ) {
                onTarget(null);
                void store(() => conversations.clear(workspaceId, demo));
              }
            }}
          >
            Clear conversation
          </Button>
        )}
      </div>
      {turns === undefined && !error && (
        <p role="status">Opening local conversation…</p>
      )}
      <div
        aria-live="polite"
        className="grid gap-4 break-words max-h-[55vh] overflow-y-auto"
        ref={history}
      >
        {turns?.map((turn) => {
          const { result, original, decision } = turn;
          const current =
            turn.sourceIds.length === analysis.names.size &&
            turn.sourceIds.every((id) => analysis.names.has(id));
          return (
            <article
              key={turn.id}
              className="min-w-0 border-t border-line py-4"
            >
              {original && <p>Original · {original.text}</p>}
              <div className="rounded-xl bg-primary/10 p-4">
                <span className="eyebrow">
                  {original ? "Your context · Unverified" : "You"}
                </span>
                <div>{turn.question}</div>
              </div>
              <p className="eyebrow">
                {original
                  ? "Revision · " + decision
                  : result.insufficient
                    ? "Insufficient evidence"
                    : "AI interpretation"}
              </p>
              {original && (
                <p>
                  Thanks for adding context. The recorded activity counts remain
                  unchanged. They cannot establish the importance of an
                  achievement.
                </p>
              )}
              <strong>{result.answer}</strong>
              {original && <p>What changed · {result.change}</p>}
              <p>{result.limitation}</p>
              {!current && <p>Earlier dataset · Excluded from new requests.</p>}
              <div className="flex flex-wrap gap-2">
                {result.months.map((m) => {
                  const rows = analysis.series[0].points[m - 1].rows.filter(
                    (row) => turn.sourceIds.includes(row.sourceId),
                  );
                  return (
                    <Button
                      key={m}
                      variant="secondary"
                      onClick={() =>
                        inspect(months[m - 1] + " · Supporting records", rows)
                      }
                    >
                      {months[m - 1]} · {rows.length} records
                    </Button>
                  );
                })}
                {current && decision === "pending" ? (
                  <>
                    <Button
                      disabled={busy}
                      onClick={() =>
                        store(() => conversations.decide(turn.id, "accepted"))
                      }
                    >
                      Accept revision
                    </Button>
                    <Button
                      disabled={busy}
                      variant="secondary"
                      onClick={() =>
                        store(() => conversations.decide(turn.id, "rejected"))
                      }
                    >
                      Reject revision
                    </Button>
                  </>
                ) : (
                  current &&
                  (!original || decision === "accepted") &&
                  !!result.months.length && (
                    <Button
                      disabled={busy}
                      variant="secondary"
                      onClick={() =>
                        onTarget({ text: result.answer, months: result.months })
                      }
                    >
                      Challenge
                    </Button>
                  )
                )}
              </div>
            </article>
          );
        })}
      </div>
      {turns && (
        <>
          {target ? (
            <div className="border-l-2 border-primary pl-4 my-4">
              <span className="eyebrow">Revisit this interpretation</span>
              <p>{target.text}</p>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => onTarget(null)}
              >
                Cancel challenge
              </Button>
            </div>
          ) : (
            <p>
              Ask about recorded activity, time or project status. For example,
              which months had fewer updates but more completed items?
            </p>
          )}
          <label>
            {target ? "What did the interpretation miss?" : "Your question"}
            <textarea
              ref={field}
              rows={3}
              maxLength={600}
              value={text}
              disabled={busy}
              onChange={(e) => setText(e.target.value)}
              className="block w-full bg-black/25 p-4 rounded-xl border border-line mt-2"
            />
          </label>
          <details className="mt-4">
            <summary className="cursor-pointer text-primary">
              Review exact request
            </summary>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all text-xs">
              {JSON.stringify(input, null, 2)}
            </pre>
          </details>
          <p className="text-sm">
            One send shares your text, monthly counts, logged minutes, the
            selected interpretation, up to three recent exchanges and three
            accepted corrections with Google Gemini via Yearly. Avoid sensitive
            details. The full history is stored in this browser.
          </p>
          {busy ? (
            <Button
              variant="secondary"
              onClick={() => controller.current?.abort()}
            >
              Cancel request
            </Button>
          ) : (
            <Button disabled={!text.trim()} onClick={() => void send()}>
              {target ? "Send correction to Gemini" : "Send question to Gemini"}
            </Button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
