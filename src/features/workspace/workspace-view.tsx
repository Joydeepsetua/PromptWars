import { useState, useRef } from "react";
import { ArrowLeft, Layers, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { repository } from "@/lib/storage/workspaces";
import type { Workspace } from "./model";
export function WorkspaceView({
  active,
  privacy,
}: {
  active: Workspace;
  privacy: boolean;
}) {
  const id = active.id;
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
      <nav aria-label="Workspace" className="flex gap-7 border-b border-line">
        <a aria-current={!privacy ? "page" : undefined} href={"#" + id}>
          Overview
        </a>
        <a
          aria-current={privacy ? "page" : undefined}
          href={"#" + id + "/privacy"}
        >
          Privacy & settings
        </a>
      </nav>
      <div className="panel mt-8">
        {privacy ? (
          <>
            <LockKeyhole />
            <h2>On this device</h2>
            <p>
              Only this browser profile holds your workspace. Anyone using this
              profile can open it. AI sharing is off.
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
          <>
            <Layers />
            <h2>Your workspace is ready</h2>
            <p>
              No records yet. File import and analysis will be available in a
              later phase.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
