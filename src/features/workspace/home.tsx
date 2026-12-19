"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { LogIn, Orbit as Logo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Login } from "@/features/auth/login";
import { Hero } from "./hero";
import { navigate, restoreRoute } from "./navigation";

const Workspaces = dynamic(() => import("./workspaces"), {
  loading: () => <p className="p-8" role="status">Opening workspaces…</p>,
});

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
