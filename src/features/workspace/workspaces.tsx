import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { ArrowUpRight, Plus, Orbit as Logo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { repository } from "@/lib/storage/workspaces";
import { CreateDialog } from "./create-dialog";
import { WorkspaceView } from "./workspace-view";
import { Hero } from "./hero";
import { navigate, useWorkspaceRoute, WorkspaceLink } from "./navigation";
import type { Workspace } from "./model";

export default function Workspaces({ onSignOut }: { onSignOut: () => void }) {
  const [items, setItems] = useState<Workspace[]>();
  const [failed, setFailed] = useState(false);
  const { id, section } = useWorkspaceRoute();
  const create = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const subscription = liveQuery(repository.list).subscribe({
      next: setItems,
      error: () => setFailed(true),
    });
    return () => {
      subscription.unsubscribe();
    };
  }, []);
  const active = items?.find((item) => item.id === id);

  return (
    <div className="mx-auto max-w-6xl px-6 sm:px-10">
      <header className="flex h-20 items-center justify-between border-b border-line">
        <WorkspaceLink
          section={null}
          className="flex items-center gap-2 text-2xl font-semibold tracking-tight"
        >
          <Logo className="text-primary" size={30} />
          Yearly
        </WorkspaceLink>
        <Button variant="secondary" onClick={onSignOut}>
          Sign out
        </Button>
      </header>
      <main className="pb-14">
        {failed ? (
          <section role="alert">
            <h2>Browser storage unavailable</h2>
            <p>Allow this site to use local storage, then retry.</p>
            <Button onClick={() => location.reload()}>Retry</Button>
          </section>
        ) : !items ? (
          <p role="status" className="py-12">
            Opening workspaces…
          </p>
        ) : id && !active ? (
          <section className="panel mt-8">
            <h2>Workspace unavailable</h2>
            <p>
              This workspace may have been removed or belongs to another
              browser.
            </p>
            <WorkspaceLink className="text-primary" section={null}>
              All workspaces
            </WorkspaceLink>
          </section>
        ) : active ? (
          <WorkspaceView key={id} active={active} section={section} />
        ) : (
          <>
            <Hero>
              <Button
                className="px-6 min-h-12"
                onClick={() => create.current?.showModal()}
              >
                <Plus size={18} />
                New workspace
              </Button>
            </Hero>
            <section className="border-t border-line">
              <h2>
                Your workspaces{" "}
                <span className="ml-2 text-base text-muted">
                  {items.length}
                </span>
              </h2>
              {!items.length ? (
                <p className="mt-3">Your first workspace will appear here.</p>
              ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <button
                      type="button"
                      className="panel text-left hover:border-primary"
                      key={item.id}
                      onClick={() => navigate("overview", item.id)}
                    >
                      <ArrowUpRight className="float-right" />
                      <span className="eyebrow">
                        {item.year} · {item.kind}
                      </span>
                      <h3 className="mt-4 text-xl">{item.name}</h3>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <CreateDialog
        dialog={create}
        onCreated={(item) => {
          navigate("overview", item.id);
        }}
      />
    </div>
  );
}
