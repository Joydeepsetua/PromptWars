"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { liveQuery } from "dexie";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, LogIn, Plus, Orbit as Logo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { repository } from "@/lib/storage/workspaces";
import { CreateDialog } from "@/features/workspace/create-dialog";
import { WorkspaceView } from "@/features/workspace/workspace-view";
import { Orbit } from "@/features/workspace/orbit";
import type { Workspace } from "@/features/workspace/model";

import { Login } from "@/features/auth/login";

import {
  navigate,
  restoreRoute,
  useWorkspaceRoute,
  WorkspaceLink,
} from "@/features/workspace/navigation";

const sessionKey = "yearly.demo";

export default function Home() {
  const loginPage = usePathname() === "/login";
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      restoreRoute();
      try {
        const active = sessionStorage.getItem(sessionKey) === "active";
        if (active && location.pathname === "/login") navigate(null, null, true);
        setSignedIn(active);
      } catch {
        setSignedIn(false);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function changeSession(active: boolean) {
    try {
      if (active) sessionStorage.setItem(sessionKey, "active");
      else sessionStorage.removeItem(sessionKey);
    } catch {
      // Keep the demo usable in memory when browser storage is blocked.
    }
    navigate(null, null, true);
    setSignedIn(active);
  }

  const openLogin = () => history.pushState(null, "", "/login");

  if (loginPage && !signedIn)
    return <Login onLogin={() => changeSession(true)} />;

  if (!signedIn)
    return (
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <header className="flex h-20 items-center gap-2 border-b border-line text-2xl font-semibold tracking-tight">
          <Logo className="text-primary" size={30} />
          Yearly
          <Button
            className="ml-auto tracking-normal"
            variant="secondary"
            disabled={signedIn === null}
            onClick={openLogin}
          >
            Log in
          </Button>
        </header>
        <main>
          <Hero description="Yearly turns your project updates and time logs into a month-by-month review. See what you finished, what slowed you down, and what to focus on next year.">
            <Button
              className="px-6 min-h-12"
              disabled={signedIn === null}
              onClick={openLogin}
            >
              <LogIn size={18} />
              Log in
            </Button>
          </Hero>
          <section className="border-t border-line" aria-labelledby="how-yearly-works">
            <h2 id="how-yearly-works">How Yearly works</h2>
            <ol className="mt-6 grid gap-6 md:grid-cols-3 md:gap-10">
              {[
                ["Bring your records", "Import a CSV, JSON, text file or text-based PDF. You can also explore the demo with sample data."],
                ["Compare months", "Did your busiest month also have the most completed tasks? Check the chart, then open a month to see the records behind it."],
                ["Plan next year", "Set goals with monthly milestones. Choose what to include in your year in review and share it as a PDF or HTML file."],
              ].map(([title, detail], index) => (
                <li key={title}>
                  <h3 className="flex items-center gap-3 text-lg font-semibold">
                    <span className="eyebrow" aria-hidden="true">0{index + 1}</span>
                    {title}
                  </h3>
                  <p className="mt-2">{detail}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-sm">
              AI is optional. You can ask Gemini about a trend, review what
              you’re sending, and correct its interpretation.
            </p>
          </section>
        </main>
      </div>
    );

  return <Workspaces onSignOut={() => changeSession(false)} />;
}

function Hero({
  children,
  description = "Create a private space to reflect on the year, on your own or for your team.",
}: {
  children: React.ReactNode;
  description?: string;
}) {
  const reduced = useReducedMotion();
  return (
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
        <p className="mb-7 max-w-md text-lg">{description}</p>
        {children}
      </motion.div>
      <Orbit />
    </div>
  );
}

function Workspaces({ onSignOut }: { onSignOut: () => void }) {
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
