import { useState, useRef } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { Dashboard } from "../analysis/dashboard";
import { ImportPanel } from "../ingestion/import-panel";
import { Button } from "@/components/ui/button";
import { repository } from "@/lib/storage/workspaces";
import type { Workspace } from "./model";
export function WorkspaceView({
  active,
  section,
}: {
  active: Workspace;
  section?: string;
}) {
  const id = active.id;
  const privacy = section === "privacy";
  const review = section === "planner" || section === "story";
  const links = [
    ["", "Overview"],
    ["import", "Import"],
    ["planner", "Planner"],
    ["story", "Story"],
    ["privacy", "Privacy & settings"],
  ];
  const remove = useRef<HTMLDialogElement>(null);
  const [deleteError, setDeleteError] = useState(false);
  return (
    <section key={id}>
      <a className="inline-flex items-center gap-2 text-sm text-muted" href="#">
        <ArrowLeft size={16} />
        All workspaces
      </a>
      <p className="eyebrow mt-10">
        {active.kind} · {active.year}
      </p>
      <h1 className="my-5 text-5xl">{active.name}</h1>
      <nav
        aria-label="Workspace"
        className="flex flex-wrap gap-x-6 border-b border-line"
      >
        {links.map(([path, label]) => (
          <a
            key={path}
            aria-current={(section ?? "") === path ? "page" : undefined}
            href={"#" + id + (path ? "/" + path : "")}
          >
            {label}
          </a>
        ))}
      </nav>
      {!privacy && section !== "import" && (
        <Dashboard id={id} workspace={active} section={section} />
      )}
      {!review && (
        <div className="panel mt-8" id="import-area">
          {privacy ? (
            <>
              <LockKeyhole />
              <h2>On this device</h2>
              <p>
                Only this browser profile holds your workspace. Anyone using
                this profile can open it. AI analysis requires approval for each
                request.
              </p>
              <p>Time zone · {active.timezone}</p>
              <Button
                variant="secondary"
                onClick={() => {
                  setDeleteError(false);
                  remove.current?.showModal();
                }}
              >
                Delete workspace
              </Button>
              <dialog ref={remove} aria-labelledby="delete-title">
                <h2 id="delete-title">Delete {active.name}?</h2>
                <p>This permanently removes the workspace from this browser.</p>
                {deleteError && (
                  <div role="alert">Deletion failed. Try again.</div>
                )}
                <div className="flex gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => remove.current?.close()}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={async () => {
                      try {
                        await repository.remove(id);
                        location.hash = "";
                      } catch {
                        setDeleteError(true);
                      }
                    }}
                  >
                    Confirm deletion
                  </Button>
                </div>
              </dialog>
            </>
          ) : (
            <ImportPanel workspace={active} />
          )}
        </div>
      )}
    </section>
  );
}
