import { useEffect, useRef, useState, useMemo } from "react";
import { ArrowUp, Sparkles, Trash2, Square } from "lucide-react";
import { lookup, spendingAnswer, spendingPrompt } from "./search";
import { liveQuery } from "dexie";
import { Button } from "@/components/ui/button";
import { conversations } from "@/lib/storage/workspaces";
import { months, type Analysis } from "../analysis/engine";
import type { Inspect } from "../analysis/dashboard";
import {
  activityAnswer,
  activityPrompt,
  buildInput,
  chatRequest,
  checkReply,
  type ChatInput,
  type Turn,
} from "./model";

async function requestError(response: Response) {
  switch (response.status) {
    case 400:
      return "Check the question and selected evidence before sending.";
    case 403:
      return "The server rejected this site address. Open Yearly at its configured address.";
    case 413:
      return "The request is too large. Shorten the question or share fewer details.";
    case 429:
      return "Request limit reached. Try again later.";
    case 503:
      return "Gemini is unavailable. Check the server’s model and API key settings.";
    case 504:
      return "Gemini took too long to reply. Try again.";
    case 502: {
      const body = await response.json().catch(() => null);
      if (body?.error === "unverified") {
        if (body.reason === "number")
          return "Gemini used a number that its cited records don’t support. Check the totals in Preview.";
        if (body.reason === "citation")
          return "Gemini omitted a source or cited unavailable evidence. For record details, review the matches and choose whether to share them.";
        if (body.reason === "revision")
          return "The revision didn’t explain the change or cite all original months. Try the correction again.";
        return "Gemini returned an incomplete or invalid reply. Please retry.";
      }
    }
  }
  return "The server couldn’t get a reply from Gemini. Try again later.";
}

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
  }, [turns, busy]);
  const loaded = turns !== undefined;
  useEffect(() => {
    if (!busy) field.current?.focus({ preventScroll: true });
  }, [target, loaded, busy]);
  const [include, allow] = useState(false);
  const context = useMemo(
    () => buildInput(analysis, turns ?? [], "", target),
    [analysis, turns, target],
  );
  const question = text.trim();
  const spending = useMemo(
    () => target ? null : spendingAnswer(analysis, question),
    [analysis, question, target],
  );
  const calculated = spending?.result ?? activityAnswer({ ...context, question });
  const needsSearch = !calculated && !!question;
  const local = useMemo(() => {
    if (!needsSearch) return { rows: [], excerpts: [], summary: "" };
    const previous = turns?.filter(
      (t) =>
        t.decision !== "pending" &&
        t.decision !== "rejected" &&
        t.sourceIds.length === analysis.names.size &&
        t.sourceIds.every((id) => analysis.names.has(id)),
    );
    const original = target?.fromRecords
      ? previous?.findLast((t) => t.result.answer === target.text)
      : undefined;
    return lookup(
      analysis,
      question,
      original?.recordIds ?? previous?.at(-1)?.recordIds,
      original?.recordIds,
    );
  }, [analysis, question, turns, target, needsSearch]);
  const input: ChatInput = { ...context, question };
  if (include && local.excerpts.length)
    input.matches = { summary: local.summary, excerpts: local.excerpts };
  const needsRecords = !!target?.fromRecords || !analysis.coverage;
  const evidenceById = useMemo(
    () => new Map(analysis.entries.map((row) => [row.id, row])),
    [analysis],
  );

  async function store(operation: () => Promise<unknown>) {
    try {
      await operation();
      fail("");
    } catch {
      fail("Could not update the local conversation. Reopen it and try again.");
    }
  }
  const canSend = !!text.trim() && !busy && (!!calculated || !needsRecords || !!input.matches);
  const prompts = [
    analysis.coverage
      ? activityPrompt
      : "Summarize my documents",
    analysis.done.length
      ? "What did I complete?"
      : analysis.series.some((s) => s.label.startsWith("Net amount"))
        ? spendingPrompt
        : "What patterns stand out?",
    analysis.durations.length
      ? "Where did I spend the most time?"
      : "What should I focus on next year?",
  ];
  function draft(value: string) {
    setText(value);
    allow(false);
    fail("");
  }
  async function send() {
    if (!canSend) return;
    if (calculated) {
      setBusy(true);
      await store(async () => {
        await conversations.append({
          workspaceId,
          demo,
          sourceIds: Array.from(analysis.names.keys()),
          question: input.question,
          calculatedLocally: true,
          result: calculated,
          recordIds: spending?.recordIds,
          original: null,
          decision: null,
        });
        draft("");
      });
      setBusy(false);
      return;
    }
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
        fail(await requestError(res));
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
        recordIds: result.references?.includes(0)
          ? local.rows.map((r) => r.id)
          : result.references?.map((i) => local.rows[i - 1].id),
        original: target,
        decision: target ? "pending" : null,
      });
      setText("");
      allow(false);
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
    <section className="yearly-chat" aria-label="Ask Yearly">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg">
          <Sparkles size={18} className="text-primary" aria-hidden />
          Ask Yearly
        </h2>
        {!!turns?.length && (
          <Button
            variant="secondary"
            className="text-xs"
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
            <Trash2 size={14} aria-hidden />
            Clear conversation
          </Button>
        )}
      </div>
      {turns === undefined && !error && (
        <p role="status">Opening local conversation…</p>
      )}
      <div
        aria-live="polite"
        className="chat-log"
        role="log"
        aria-label="Conversation"
        ref={history}
      >
        {turns?.length === 0 && !busy && !target && (
          <div className="my-auto py-6 text-center">
            <Sparkles
              className="mx-auto text-primary mb-4"
              size={28}
              aria-hidden
            />
            <h3 className="text-2xl font-semibold tracking-tight">
              What would you like to know?
            </h3>
            <p className="mt-2 text-sm">
              Start with a question or choose a suggestion.
            </p>
            <div className="flex flex-wrap gap-2 mt-5 justify-center">
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  className="question-chip"
                  onClick={() => {
                    draft(prompt);
                    field.current?.focus();
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns?.map((turn) => {
          const { result, original, decision } = turn;
          const cited =
            turn.recordIds?.flatMap((id) => evidenceById.get(id) ?? []) ?? [];

          const current =
            turn.sourceIds.length === analysis.names.size &&
            turn.sourceIds.every((id) => analysis.names.has(id));
          return (
            <article key={turn.id} className="min-w-0 py-2">
              {original && <p>Original · {original.text}</p>}
              <div className="user-bubble">
                <span className="eyebrow">
                  {original ? "Your context · Unverified" : "You"}
                </span>
                <div className="whitespace-pre-wrap">{turn.question}</div>
              </div>
              <div className="answer-bubble">
                <p className="eyebrow flex items-center gap-2 mb-2">
                  <Sparkles size={14} aria-hidden />
                  {original
                    ? "Revision · " + decision
                    : result.insufficient
                      ? "Insufficient evidence"
                      : turn.calculatedLocally ? "Yearly · Calculated locally" : "Yearly · AI"}
                </p>
                {original && (
                  <p>
                    Thanks for adding context. The recorded activity counts
                    remain unchanged. They cannot establish the importance of an
                    achievement.
                  </p>
                )}
                <div className="whitespace-pre-wrap leading-relaxed">
                  {result.answer}
                </div>
                {original && <p>What changed · {result.change}</p>}
                <p className="mt-2 mb-3 text-sm">{result.limitation}</p>
                {!current && (
                  <p>Earlier dataset · Excluded from new requests.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {cited.length > 0 && (
                    <Button
                      variant="secondary"
                      onClick={() => inspect("Cited records", cited)}
                    >
                      View {cited.length} cited{" "}
                      {cited.length === 1 ? "record" : "records"}
                    </Button>
                  )}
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
                    (!!result.months.length || !!cited.length) && (
                      <Button
                        disabled={busy}
                        variant="secondary"
                        onClick={() => {
                          draft("");
                          onTarget({
                            text: result.answer,
                            months: result.months,
                            fromRecords: cited.length ? true : undefined,
                          });
                        }}
                      >
                        Challenge
                      </Button>
                    )
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {busy && (
          <div>
            <div className="user-bubble whitespace-pre-wrap">{text}</div>
            <p className="text-primary text-sm" role="status">
              Yearly is reviewing the evidence…
            </p>
          </div>
        )}
      </div>
      {turns && (
        <div className="chat-footer">
          {target && (
            <div className="flex gap-2 items-start justify-between border-l-2 border-primary pl-3 mb-3">
              <div className="min-w-0">
                <span className="eyebrow">Challenging</span>
                <p className="line-clamp-2 text-sm break-words">
                  {target.text}
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  onTarget(null);
                  draft("");
                }}
              >
                Cancel challenge
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="mb-3">
              {error}
            </p>
          )}
          {text.trim() && !busy && !calculated && (
            <div className="mb-2 text-sm">
              {local.rows.length ? (
                <>
                  <details className="local-matches">
                    <summary className="text-primary py-1 break-words">
                      {local.summary} · Preview
                    </summary>
                    <div className="max-h-40 overflow-auto">
                      {local.excerpts.map((excerpt, i) => (
                        <button
                          type="button"
                          className="block w-full text-left py-2 border-t border-line break-words"
                          key={local.rows[i].id}
                          onClick={() =>
                            inspect("Matching record", [local.rows[i]])
                          }
                        >
                          <span className="block text-primary">
                            {analysis.names.get(local.rows[i].sourceId)} ·{" "}
                            {local.rows[i].location}
                          </span>
                          {excerpt}
                        </button>
                      ))}
                      {local.rows.length > local.excerpts.length && (
                        <Button
                          variant="secondary"
                          onClick={() => inspect("All matches", local.rows)}
                        >
                          See all matches
                        </Button>
                      )}
                    </div>
                  </details>
                  <label className="block py-1">
                    <input
                      type="checkbox"
                      checked={include}
                      onChange={(e) => allow(e.target.checked)}
                      aria-label="Include the summary and matching excerpts"
                    />
                    Share summary and {local.excerpts.length}{" "}
                    {local.excerpts.length === 1 ? "excerpt" : "excerpts"} with
                    Gemini for this reply
                  </label>
                  {needsRecords && !include && (
                    <p>Choose the excerpts above to send this question.</p>
                  )}
                </>
              ) : (
                <p>
                  {needsRecords
                    ? "This question needs a matching record. Try a name, date or phrase from your file."
                    : "No matching excerpts. You can still ask about monthly totals."}
                </p>
              )}
            </div>
          )}
          <div className="chat-compose">
            <textarea
              ref={field}
              rows={2}
              maxLength={600}
              value={busy ? "" : text}
              disabled={busy}
              aria-label={
                target ? "What did the interpretation miss?" : "Your question"
              }
              placeholder={
                busy
                  ? "Waiting for a reply…"
                  : target
                    ? "What did the interpretation miss?"
                    : "Ask about your year…"
              }
              onChange={(e) => draft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            {busy ? (
              <Button
                aria-label="Cancel request"
                onClick={() => controller.current?.abort()}
              >
                <Square size={17} />
              </Button>
            ) : (
              <Button
                disabled={!canSend}
                onClick={() => void send()}
                aria-label={
                  target
                    ? "Send correction to Gemini"
                    : spending ? "Calculate net amount"
                    : calculated ? "Calculate monthly activity" : "Send question to Gemini"
                }
                title="Send · Enter"
              >
                <ArrowUp size={21} />
              </Button>
            )}
          </div>
          <div className="flex flex-wrap justify-between items-start gap-2 mt-2 text-xs text-muted">
            <span>
              {calculated
                ? "Calculated on this device. No Gemini request for this question."
                : "Gemini receives your message, monthly totals, recent context and approved excerpts."}
            </span>
            <span className="hidden sm:inline">
              Enter to send · Shift + Enter for a new line
            </span>
          </div>
          <details hidden={!!calculated} className="mt-2 text-xs text-muted">
            <summary>Review exact request</summary>
            <p className="my-2">
              Includes logged minutes, any selected interpretation, up to three
              recent exchanges and three accepted corrections. Excerpts can
              contain private text or amounts. History is stored in this
              browser.
            </p>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all">
              {JSON.stringify(input, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
}
