import { WorkspaceLink } from "../workspace/navigation";
import { sampleProjects } from "./sample";
import { useState, useEffect, useRef } from "react";
import { liveQuery } from "dexie";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { imports } from "@/lib/storage/workspaces";
import type { Workspace } from "../workspace/model";
import type { Entry, Source } from "./model";
import { Review, Rows, type Loaded } from "./review";

function Reader({
  file,
  demo,
  workspace,
  sources,
  finish,
}: {
  file: File;
  demo: boolean;
  workspace: Workspace;
  sources: Source[];
  finish: (message: string) => void;
}) {
  const [state, set] = useState<Loaded | string>();
  useEffect(() => {
    const worker = new Worker(new URL("./reader.worker.ts", import.meta.url), {
      type: "module",
    });
    const timeout = setTimeout(() => {
      worker.terminate();
      set("Reading timed out. Try a smaller file.");
    }, 45000);
    worker.onmessage = ({ data }) => {
      clearTimeout(timeout);
      set(data.error ?? data);
      worker.terminate();
    };
    worker.onerror = () => {
      clearTimeout(timeout);
      set("The file reader failed. Check the file format.");
      worker.terminate();
    };
    worker.postMessage(file);
    return () => {
      clearTimeout(timeout);
      worker.terminate();
    };
  }, [file]);
  if (
    state &&
    typeof state !== "string" &&
    !sources.some((s) => s.digest === state.digest)
  )
    return (
      <Review
        data={state}
        file={file}
        demo={demo}
        workspace={workspace}
        finish={finish}
      />
    );
  return (
    <>
      <p role="status" className="break-all">
        {file.name} ·{" "}
        {!state
          ? "Reading locally…"
          : typeof state === "string"
            ? state
            : "Already imported in this workspace."}
      </p>
      <Button variant="secondary" onClick={() => finish("File skipped.")}>
        {state ? "Skip file" : "Cancel"}
      </Button>
    </>
  );
}
function Saved({ source }: { source: Source }) {
  const [rows, show] = useState<Entry[]>();
  const [failed, fail] = useState(false);
  return (
    <div className="border-t border-line py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 break-all">
          {source.demo && <strong className="text-primary">Sample · </strong>}
          {source.name}
          <div className="text-sm text-muted">
            {source.settings.kind} · {source.count} records
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                show(rows ? undefined : await imports.preview(source.id));
              } catch {
                fail(true);
              }
            }}
          >
            {rows ? "Hide" : "Preview"}
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              if (
                confirm(
                  "Remove this source, its records and all dependent conversations, plans and story settings?",
                )
              )
                try {
                  await imports.remove(source.id);
                } catch {
                  fail(true);
                }
            }}
          >
            Remove
          </Button>
        </div>
      </div>
      {failed && <div role="alert">Storage operation failed. Try again.</div>}
      {rows && (
        <>
          <small>Up to 10 saved records</small>
          <Rows rows={rows} />
        </>
      )}
    </div>
  );
}
export function ImportPanel({ workspace }: { workspace: Workspace }) {
  const input = useRef<HTMLInputElement>(null);
  const [sources, setSources] = useState<Source[]>();
  const [message, notify] = useState("");
  const [queue, enqueue] = useState<File[]>([]);
  const [demo, sample] = useState(false);
  useEffect(() => {
    const sub = liveQuery(() => imports.list(workspace.id)).subscribe({
      next: setSources,
      error: () => notify("Cannot read saved sources. Reload to retry."),
    });
    return () => sub.unsubscribe();
  }, [workspace.id]);
  function select(files: File[], isSample = false) {
    if (
      files.length > 25 ||
      files.some((f) => f.size > 20000000) ||
      files.reduce((n, f) => n + f.size, 0) > 100000000
    ) {
      notify("Choose up to 25 files, 20 MB each and 100 MB total.");
      return;
    }
    sample(isSample);
    notify("");
    enqueue(files);
  }
  function finish(status: string) {
    notify(status);
    enqueue((current) => current.slice(1));
  }
  return (
    <>
      <div className="flex flex-wrap justify-between items-center">
        <h2>Import data</h2>
        <span className="text-sm text-muted">
          {sources?.reduce((n, s) => n + s.count, 0) ?? 0} saved records
        </span>
      </div>
      {!!sources?.length && !queue.length && (
        <WorkspaceLink
          section="overview"
          className="inline-block text-primary mb-3 hover:underline"
        >
          View overview →
        </WorkspaceLink>
      )}
      <div role="status" className="break-all">
        {message}
      </div>
      {!sources ? (
        <p>Opening local storage…</p>
      ) : queue.length ? (
        <div className="my-4">
          <p>{queue.length} files remaining · Review before saving</p>
          <Reader
            key={queue.length}
            file={queue[0]}
            workspace={workspace}
            sources={sources}
            demo={demo}
            finish={finish}
          />
        </div>
      ) : (
        <div
          className="my-5 rounded-2xl border border-dashed border-primary/60 bg-primary/5 p-6 text-center"
          role="group"
          aria-label="File import"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            select(Array.from(e.dataTransfer.files));
          }}
        >
          <FileUp className="mx-auto text-primary" size={30} />
          <h3 className="mt-4 text-lg">Drop your files here</h3>
          <p>CSV, JSON, TXT, Markdown or text PDF · 20 MB each</p>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            aria-label="Import files"
            accept=".csv,.json,.txt,.md,.markdown,.pdf"
            onChange={(e) => {
              select(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => input.current?.click()}>Choose files</Button>
            <Button
              variant="secondary"
              onClick={() =>
                select(
                  [
                    new File(
                      [JSON.stringify(sampleProjects(workspace.year))],
                      "sample-projects.json",
                    ),
                  ],
                  true,
                )
              }
            >
              Try sample data
            </Button>
          </div>
        </div>
      )}
      <p className="text-sm">
        Only mapped fields are saved in this browser. Original files stay on
        your device.
      </p>
      {sources?.map((source) => (
        <Saved key={source.id} source={source} />
      ))}
    </>
  );
}
