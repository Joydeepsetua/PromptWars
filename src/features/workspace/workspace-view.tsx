import { useState, useRef } from "react";
import { ArrowLeft, LockKeyhole, MessageCircle } from "lucide-react";
import { Dashboard } from "../analysis/dashboard";
import { ImportPanel } from "../ingestion/import-panel";
import { Button } from "@/components/ui/button";
import { repository } from "@/lib/storage/workspaces";
import { navigate, WorkspaceLink } from "./navigation";
import { sections, type Section } from "./sections";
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
  const importing = section === "import";
  const links = Object.keys(sections) as Section[];
  const remove = useRef<HTMLDialogElement>(null);
  const [deleteError, setDeleteError] = useState(false);
  return (
    <section key={id}>
      <WorkspaceLink
        className="inline-flex items-center gap-2 text-sm text-muted"
        section={null}
      >
        <ArrowLeft size={16} />
        All workspaces
      </WorkspaceLink>
      <p className="eyebrow mt-5">
        {active.kind} · {active.year}
      </p>
      <h1 className="my-3 text-3xl sm:text-4xl">{active.name}</h1>
      <nav
        aria-label="Workspace"
        className="flex flex-wrap gap-x-4 sm:gap-x-7 border-b border-line text-sm font-medium"
      >
        {links.map((path) => (
          <WorkspaceLink
            className="inline-flex items-center gap-1.5"
            key={path}
            aria-current={(section ?? "overview") === path ? "page" : undefined}
            section={path}
          >
            {path === "chat" && (
              <MessageCircle size={16} className="text-primary" aria-hidden />
            )}
            {sections[path]}
          </WorkspaceLink>
        ))}
      </nav>
      {!privacy && !importing && (
        <Dashboard id={id} workspace={active} section={section} />
      )}
      {(privacy || importing) && (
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
                        navigate(null, null, true);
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
