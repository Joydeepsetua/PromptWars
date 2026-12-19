"use client";
import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Plus, ShieldCheck, Orbit as Logo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { repository } from "@/lib/storage/workspaces";
import { CreateDialog } from "@/features/workspace/create-dialog";
import { WorkspaceView } from "@/features/workspace/workspace-view";
import { Orbit } from "@/features/workspace/orbit";
import type { Workspace } from "@/features/workspace/model";

export default function Home() {
  const reduced = useReducedMotion();
  const [items, setItems] = useState<Workspace[]>();
  const [failed, setFailed] = useState(false);
  const [hash, setHash] = useState("");
  const create = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sync = () => setHash(location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    const subscription = liveQuery(repository.list).subscribe({
      next: setItems,
      error: () => setFailed(true),
    });
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  const [id, section] = hash.slice(1).split("/");
  const active = items?.find((item) => item.id === id);
  const privacy = section === "privacy";
  return (
    <div className="mx-auto max-w-6xl px-6 sm:px-10">
      <header className="flex h-20 items-center justify-between border-b border-line">
        <a
          href="#"
          className="flex items-center gap-2 text-2xl font-semibold tracking-tight"
        >
          <Logo className="text-primary" size={30} />
          Yearly
        </a>
        <span className="flex items-center gap-2 text-sm text-muted">
          <ShieldCheck className="text-teal-300" size={17} />
          Local only
        </span>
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
        ) : active ? (
          <WorkspaceView key={id} active={active} privacy={privacy} />
        ) : (
          <>
            <div className="hero">
              <motion.div
                initial={reduced ? false : { y: 10 }}
                animate={{ y: 0 }}
                className="relative z-10"
              >
                <div className="eyebrow">Year in review</div>
                <h1 className="headline">
                  Your year.
                  <br />
                  <span>Understood.</span>
                </h1>
                <p className="mb-7 max-w-md text-lg">
                  Create a private space to reflect on the year, on your own or
                  for your team.
                </p>
                <Button
                  className="px-6 min-h-12"
                  onClick={() => create.current?.showModal()}
                >
                  <Plus size={18} />
                  New workspace
                </Button>
              </motion.div>
              <Orbit />
            </div>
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
                    <a
                      className="panel hover:border-primary"
                      key={item.id}
                      href={"#" + item.id}
                    >
                      <ArrowUpRight className="float-right" />
                      <span className="eyebrow">
                        {item.year} · {item.kind}
                      </span>
                      <h3 className="mt-4 text-xl">{item.name}</h3>
                    </a>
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
          location.hash = item.id;
        }}
      />
    </div>
  );
}
